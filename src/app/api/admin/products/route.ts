import { desc } from "drizzle-orm";
import { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { products } from "@/db/schema";
import { badRequest, ok, requireAdmin } from "@/lib/api";

const createProductSchema = z.object({
  name: z.string().min(2).max(255),
  description: z.string().max(5000).optional().default(""),
  priceCents: z.number().int().positive(),
  currency: z.string().min(3).max(8).optional().default("usd"),
  inventory: z.number().int().min(0).optional().default(0),
  imageUrl: z.string().url().optional().nullable(),
  sku: z.string().max(80).optional().nullable(),
  status: z.enum(["active", "archived"]).optional().default("active"),
});

export async function GET(request: NextRequest) {
  const auth = await requireAdmin(request);
  if (auth.response) return auth.response;

  const items = await db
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
      updatedAt: products.updatedAt,
    })
    .from(products)
    .orderBy(desc(products.createdAt));

  return ok({ items });
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin(request);
  if (auth.response) return auth.response;

  try {
    const body = await request.json();
    const parsed = createProductSchema.safeParse(body);

    if (!parsed.success) {
      return badRequest("Invalid product data", parsed.error.flatten());
    }

    const [created] = await db
      .insert(products)
      .values({
        ...parsed.data,
        currency: parsed.data.currency.toLowerCase(),
      })
      .returning();

    return ok({ product: created }, { status: 201 });
  } catch {
    return badRequest("Invalid JSON body");
  }
}
