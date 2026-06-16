import { eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { products } from "@/db/schema";
import { badRequest, notFound, ok, requireAdmin } from "@/lib/api";

const updateProductSchema = z.object({
  name: z.string().min(2).max(255).optional(),
  description: z.string().max(5000).optional(),
  priceCents: z.number().int().positive().optional(),
  currency: z.string().min(3).max(8).optional(),
  inventory: z.number().int().min(0).optional(),
  imageUrl: z.string().url().optional().nullable(),
  sku: z.string().max(80).optional().nullable(),
  status: z.enum(["active", "archived"]).optional(),
});

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin(request);
  if (auth.response) return auth.response;

  const { id } = await params;

  try {
    const body = await request.json();
    const parsed = updateProductSchema.safeParse(body);

    if (!parsed.success) {
      return badRequest("Invalid product data", parsed.error.flatten());
    }

    const payload = parsed.data;

    if (Object.keys(payload).length === 0) {
      return badRequest("No fields to update");
    }

    const [updated] = await db
      .update(products)
      .set({
        ...payload,
        currency: payload.currency?.toLowerCase(),
        updatedAt: new Date(),
      })
      .where(eq(products.id, id))
      .returning();

    if (!updated) {
      return notFound("Product not found");
    }

    return ok({ product: updated });
  } catch {
    return badRequest("Invalid JSON body");
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin(request);
  if (auth.response) return auth.response;

  const { id } = await params;

  const [updated] = await db
    .update(products)
    .set({ status: "archived", updatedAt: new Date() })
    .where(eq(products.id, id))
    .returning({ id: products.id, status: products.status });

  if (!updated) {
    return notFound("Product not found");
  }

  return ok({ product: updated });
}
