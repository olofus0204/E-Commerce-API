import { and, eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { db } from "@/db";
import { cartItems } from "@/db/schema";
import { notFound, ok, requireAuth } from "@/lib/api";
import { getDetailedCartByUserId, getOrCreateCart } from "@/lib/cart";

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ productId: string }> },
) {
  const auth = await requireAuth(request);
  if (auth.response) return auth.response;

  const { productId } = await params;
  const cart = await getOrCreateCart(auth.user.id);

  const [deleted] = await db
    .delete(cartItems)
    .where(and(eq(cartItems.cartId, cart.id), eq(cartItems.productId, productId)))
    .returning({ id: cartItems.id });

  if (!deleted) {
    return notFound("Item not found in cart");
  }

  const detailedCart = await getDetailedCartByUserId(auth.user.id);
  return ok({ cart: detailedCart });
}
