import { and, asc, count, desc, eq, ilike, or } from "drizzle-orm";
import { db } from "@/db";
import { products } from "@/db/schema";
import { ok } from "@/lib/api";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search")?.trim() ?? "";
  const page = Number(searchParams.get("page") ?? "1");
  const limit = Number(searchParams.get("limit") ?? "12");

  const safePage = Number.isFinite(page) && page > 0 ? page : 1;
  const safeLimit = Number.isFinite(limit) ? Math.min(Math.max(limit, 1), 50) : 12;
  const offset = (safePage - 1) * safeLimit;

  const whereClause = and(
    eq(products.status, "active"),
    search
      ? or(ilike(products.name, `%${search}%`), ilike(products.description, `%${search}%`))
      : undefined,
  );

  const [items, totalRows] = await Promise.all([
    db
      .select({
        id: products.id,
        name: products.name,
        description: products.description,
        priceCents: products.priceCents,
        currency: products.currency,
        inventory: products.inventory,
        imageUrl: products.imageUrl,
        sku: products.sku,
        status: products.status,
        createdAt: products.createdAt,
      })
      .from(products)
      .where(whereClause)
      .orderBy(desc(products.createdAt), asc(products.name))
      .limit(safeLimit)
      .offset(offset),
    db.select({ value: count() }).from(products).where(whereClause),
  ]);

  const total = totalRows[0]?.value ?? 0;

  return ok({
    items,
    page: safePage,
    limit: safeLimit,
    total,
    totalPages: Math.max(1, Math.ceil(total / safeLimit)),
  });
}
