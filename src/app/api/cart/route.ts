import { NextRequest } from "next/server";
import { getDetailedCartByUserId } from "@/lib/cart";
import { ok, requireAuth } from "@/lib/api";

export async function GET(request: NextRequest) {
  const auth = await requireAuth(request);
  if (auth.response) return auth.response;

  const cart = await getDetailedCartByUserId(auth.user.id);
  return ok({ cart });
}
