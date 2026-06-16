import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { cartItems, carts, products } from "@/db/schema";

export async function getOrCreateCart(userId: string) {
  const existing = await db.query.carts.findFirst({
    where: eq(carts.userId, userId),
  });

  if (existing) {
    return existing;
  }

  const [created] = await db.insert(carts).values({ userId }).returning();
  return created;
}

export async function getDetailedCartByUserId(userId: string) {
  const cart = await getOrCreateCart(userId);

  const rows = await db
    .select({
      itemId: cartItems.id,
      quantity: cartItems.quantity,
      unitPriceCents: cartItems.unitPriceCents,
      productId: products.id,
      productName: products.name,
      productDescription: products.description,
      productImageUrl: products.imageUrl,
      inventory: products.inventory,
      status: products.status,
      lineTotalCents: sql<number>`${cartItems.quantity} * ${cartItems.unitPriceCents}`,
    })
    .from(cartItems)
    .innerJoin(products, eq(cartItems.productId, products.id))
    .where(eq(cartItems.cartId, cart.id));

  const subtotalCents = rows.reduce((sum, row) => sum + row.lineTotalCents, 0);

  return {
    id: cart.id,
    userId: cart.userId,
    items: rows,
    subtotalCents,
    currency: "usd",
  };
}

export async function getCartItemsForCheckout(cartId: string) {
  return db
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
    .where(eq(cartItems.cartId, cartId));
}

export async function decrementInventory(items: Array<{ productId: string; quantity: number }>) {
  if (items.length === 0) return;

  const ids = items.map((item) => item.productId);
  const productsInScope = await db
    .select({ id: products.id, inventory: products.inventory })
    .from(products)
    .where(inArray(products.id, ids));

  for (const item of items) {
    const product = productsInScope.find((p) => p.id === item.productId);
    if (!product || product.inventory < item.quantity) {
      throw new Error(`Insufficient inventory for product ${item.productId}`);
    }
  }

  for (const item of items) {
    await db
      .update(products)
      .set({
        inventory: sql`${products.inventory} - ${item.quantity}`,
        updatedAt: new Date(),
      })
      .where(and(eq(products.id, item.productId), sql`${products.inventory} >= ${item.quantity}`));
  }
}
