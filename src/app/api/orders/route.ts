import { desc, eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { db } from "@/db";
import { orderItems, orders } from "@/db/schema";
import { ok, requireAuth } from "@/lib/api";

export async function GET(request: NextRequest) {
  const auth = await requireAuth(request);
  if (auth.response) return auth.response;

  const rows = await db
    .select({
      id: orders.id,
      status: orders.status,
      totalAmountCents: orders.totalAmountCents,
      currency: orders.currency,
      paymentProvider: orders.paymentProvider,
      paymentReference: orders.paymentReference,
      createdAt: orders.createdAt,
      itemProductName: orderItems.productName,
      itemQuantity: orderItems.quantity,
      itemTotalPriceCents: orderItems.totalPriceCents,
    })
    .from(orders)
    .leftJoin(orderItems, eq(orderItems.orderId, orders.id))
    .where(eq(orders.userId, auth.user.id))
    .orderBy(desc(orders.createdAt));

  const map = new Map<
    string,
    {
      id: string;
      status: string;
      totalAmountCents: number;
      currency: string;
      paymentProvider: string;
      paymentReference: string | null;
      createdAt: Date;
      items: Array<{ productName: string; quantity: number; totalPriceCents: number }>;
    }
  >();

  for (const row of rows) {
    if (!map.has(row.id)) {
      map.set(row.id, {
        id: row.id,
        status: row.status,
        totalAmountCents: row.totalAmountCents,
        currency: row.currency,
        paymentProvider: row.paymentProvider,
        paymentReference: row.paymentReference,
        createdAt: row.createdAt,
        items: [],
      });
    }

    if (row.itemProductName) {
      map.get(row.id)?.items.push({
        productName: row.itemProductName,
        quantity: row.itemQuantity ?? 0,
        totalPriceCents: row.itemTotalPriceCents ?? 0,
      });
    }
  }

  return ok({ orders: Array.from(map.values()) });
}
