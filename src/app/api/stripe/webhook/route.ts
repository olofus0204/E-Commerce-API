import { and, eq, gte, sql } from "drizzle-orm";
import { NextRequest } from "next/server";
import Stripe from "stripe";
import { db } from "@/db";
import { cartItems, carts, orderItems, orders, products } from "@/db/schema";
import { getStripeClient } from "@/lib/stripe";

export async function POST(request: NextRequest) {
  const stripe = getStripeClient();
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!stripe || !webhookSecret) {
    return new Response("Stripe webhook is not configured", { status: 400 });
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return new Response("Missing stripe signature", { status: 400 });
  }

  const payload = await request.text();

  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(payload, signature, webhookSecret);
  } catch {
    return new Response("Invalid signature", { status: 400 });
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;

    if (session.payment_status !== "paid") {
      return new Response("ignored", { status: 200 });
    }

    const orderId = session.metadata?.orderId;
    if (orderId) {
      const order = await db.query.orders.findFirst({
        where: eq(orders.id, orderId),
      });

      if (order && order.status === "pending") {
        const items = await db.query.orderItems.findMany({
          where: eq(orderItems.orderId, orderId),
          columns: {
            productId: true,
            quantity: true,
          },
        });

        let inventoryFailed = false;

        await db.transaction(async (tx) => {
          for (const item of items) {
            const updated = await tx
              .update(products)
              .set({
                inventory: sql`${products.inventory} - ${item.quantity}`,
                updatedAt: new Date(),
              })
              .where(and(eq(products.id, item.productId), gte(products.inventory, item.quantity)))
              .returning({ id: products.id });

            if (updated.length === 0) {
              inventoryFailed = true;
              break;
            }
          }

          await tx
            .update(orders)
            .set({ status: inventoryFailed ? "failed" : "paid", updatedAt: new Date() })
            .where(eq(orders.id, orderId));

          if (!inventoryFailed) {
            const userCart = await tx.query.carts.findFirst({
              where: eq(carts.userId, order.userId),
              columns: { id: true },
            });

            if (userCart) {
              await tx.delete(cartItems).where(eq(cartItems.cartId, userCart.id));
            }
          }
        });
      }
    }
  }

  return new Response("ok", { status: 200 });
}
