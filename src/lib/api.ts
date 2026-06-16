import { NextRequest, NextResponse } from "next/server";
import { getAuthUserFromRequest } from "@/lib/auth";

export function ok<T>(data: T, init?: ResponseInit) {
  return NextResponse.json(data, init);
}

export function badRequest(message: string, details?: unknown) {
  return NextResponse.json({ error: message, details }, { status: 400 });
}

export function unauthorized(message = "Unauthorized") {
  return NextResponse.json({ error: message }, { status: 401 });
}

export function forbidden(message = "Forbidden") {
  return NextResponse.json({ error: message }, { status: 403 });
}

export function notFound(message = "Not found") {
  return NextResponse.json({ error: message }, { status: 404 });
}

export function serverError(message = "Internal server error") {
  return NextResponse.json({ error: message }, { status: 500 });
}

export async function requireAuth(request: NextRequest) {
  const user = await getAuthUserFromRequest(request);
  if (!user) {
    return { user: null, response: unauthorized() };
  }

  return { user, response: null };
}

export async function requireAdmin(request: NextRequest) {
  const auth = await requireAuth(request);

  if (auth.response) {
    return auth;
  }

  if (!auth.user || auth.user.role !== "admin") {
    return { user: auth.user, response: forbidden("Admin access required") };
  }

  return { user: auth.user, response: null };
}
