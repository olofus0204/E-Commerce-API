import { and, eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { cartItems, products } from "@/db/schema";
import { badRequest, notFound, ok, requireAuth } from "@/lib/api";
import { getDetailedCartByUserId, getOrCreateCart } from "@/lib/cart";

const addToCartSchema = z.object({
  productId: z.string().uuid(),
  quantity: z.number().int().min(1).max(100).optional().default(1),
});

export async function POST(request: NextRequest) {
  const auth = await requireAuth(request);
  if (auth.response) return auth.response;

  try {
    const body = await request.json();
    const parsed = addToCartSchema.safeParse(body);

    if (!parsed.success) {
      return badRequest("Invalid cart item payload", parsed.error.flatten());
    }

    const product = await db.query.products.findFirst({
      where: eq(products.id, parsed.data.productId),
      columns: {
        id: true,
        status: true,
        inventory: true,
        priceCents: true,
      },
    });

    if (!product || product.status !== "active") {
      return notFound("Product not found");
    }

    if (product.inventory < parsed.data.quantity) {
      return badRequest("Not enough inventory");
    }

    const cart = await getOrCreateCart(auth.user.id);

    const existing = await db.query.cartItems.findFirst({
      where: and(eq(cartItems.cartId, cart.id), eq(cartItems.productId, parsed.data.productId)),
    });

    if (existing) {
      const updatedQuantity = existing.quantity + parsed.data.quantity;
      if (updatedQuantity > product.inventory) {
        return badRequest("Requested quantity exceeds inventory");
      }

      await db
        .update(cartItems)
        .set({ quantity: updatedQuantity, updatedAt: new Date() })
        .where(eq(cartItems.id, existing.id));
    } else {
      await db.insert(cartItems).values({
        cartId: cart.id,
        productId: parsed.data.productId,
        quantity: parsed.data.quantity,
        unitPriceCents: product.priceCents,
      });
    }

    const detailedCart = await getDetailedCartByUserId(auth.user.id);

    return ok({ cart: detailedCart });
  } catch {
    return badRequest("Invalid JSON body");
  }
}
