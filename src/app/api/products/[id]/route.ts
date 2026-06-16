import { eq } from "drizzle-orm";
import { db } from "@/db";
import { products } from "@/db/schema";
import { notFound, ok } from "@/lib/api";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const product = await db.query.products.findFirst({
    where: eq(products.id, id),
    columns: {
      id: true,
      name: true,
      description: true,
      priceCents: true,
      currency: true,
      inventory: true,
      imageUrl: true,
      sku: true,
      status: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  if (!product || product.status !== "active") {
    return notFound("Product not found");
  }

  return ok({ product });
}
