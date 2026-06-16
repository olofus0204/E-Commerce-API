import { and, eq, gte, sql } from "drizzle-orm";
import { NextRequest } from "next/server";
import { db } from "@/db";
import { cartItems, orders, orderItems, products } from "@/db/schema";
import { badRequest, ok, requireAuth, serverError } from "@/lib/api";
import { getOrCreateCart } from "@/lib/cart";
import { getStripeClient } from "@/lib/stripe";

export async function POST(request: NextRequest) {
  const auth = await requireAuth(request);
  if (auth.response) return auth.response;

  const cart = await getOrCreateCart(auth.user.id);

  const items = await db
    .select({
      cartItemId: cartItems.id,
      productId: products.id,
      productName: products.name,
      quantity: cartItems.quantity,
      unitPriceCents: cartItems.unitPriceCents,
      inventory: products.inventory,
      status: products.status,
    })
    .from(cartItems)
    .innerJoin(products, eq(cartItems.productId, products.id))
    .where(eq(cartItems.cartId, cart.id));

  if (items.length === 0) {
    return badRequest("Cart is empty");
  }

  for (const item of items) {
    if (item.status !== "active") {
      return badRequest(`Product is not purchasable: ${item.productName}`);
    }

    if (item.inventory < item.quantity) {
      return badRequest(`Insufficient inventory for: ${item.productName}`);
    }
  }

  const totalAmountCents = items.reduce((sum, item) => sum + item.quantity * item.unitPriceCents, 0);

  const stripe = getStripeClient();

  const [order] = await db
    .insert(orders)
    .values({
      userId: auth.user.id,
      status: "pending",
      paymentProvider: stripe ? "stripe" : "manual",
      totalAmountCents,
      currency: "usd",
    })
    .returning();

  await db.insert(orderItems).values(
    items.map((item) => ({
      orderId: order.id,
      productId: item.productId,
      productName: item.productName,
      quantity: item.quantity,
      unitPriceCents: item.unitPriceCents,
      totalPriceCents: item.quantity * item.unitPriceCents,
    })),
  );

  if (!stripe) {
    try {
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
            throw new Error(`Insufficient inventory for ${item.productName}`);
          }
        }

        await tx.delete(cartItems).where(eq(cartItems.cartId, cart.id));

        await tx
          .update(orders)
          .set({ status: "paid", updatedAt: new Date() })
          .where(eq(orders.id, order.id));
      });
    } catch (error) {
      await db
        .update(orders)
        .set({ status: "failed", updatedAt: new Date() })
        .where(eq(orders.id, order.id));

      if (error instanceof Error && error.message.includes("Insufficient inventory")) {
        return badRequest(error.message);
      }

      return serverError();
    }

    return ok({
      orderId: order.id,
      status: "paid",
      message:
        "Stripe is not configured. Order has been processed in manual development mode.",
    });
  }

  const origin = process.env.NEXT_PUBLIC_APP_URL ?? new URL(request.url).origin;

  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    success_url: `${origin}/checkout/success?orderId=${order.id}`,
    cancel_url: `${origin}/checkout/cancel?orderId=${order.id}`,
    metadata: {
      orderId: order.id,
      userId: auth.user.id,
    },
    line_items: items.map((item) => ({
      quantity: item.quantity,
      price_data: {
        currency: "usd",
        unit_amount: item.unitPriceCents,
        product_data: {
          name: item.productName,
        },
      },
    })),
  });

  await db
    .update(orders)
    .set({ paymentReference: session.id, updatedAt: new Date() })
    .where(eq(orders.id, order.id));

  return ok({
    orderId: order.id,
    status: "pending",
    paymentProvider: "stripe",
    checkoutUrl: session.url,
    sessionId: session.id,
  });
}
