import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { carts, users } from "@/db/schema";
import { badRequest, ok, serverError } from "@/lib/api";
import { hashPassword, signAuthToken } from "@/lib/auth";

const signupSchema = z.object({
  email: z.string().email().max(255),
  password: z.string().min(8).max(128),
  fullName: z.string().min(2).max(255),
});

function isUniqueViolation(error: unknown) {
  if (!error || typeof error !== "object") return false;
  const maybeCode = (error as { code?: string }).code;
  return maybeCode === "23505";
}

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return badRequest("Invalid JSON body");
  }

  const parsed = signupSchema.safeParse(body);

  if (!parsed.success) {
    return badRequest("Invalid request body", parsed.error.flatten());
  }

  const email = parsed.data.email.toLowerCase().trim();

  try {
    const existing = await db.query.users.findFirst({
      where: eq(users.email, email),
      columns: { id: true },
    });

    if (existing) {
      return badRequest("Email already in use");
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const adminEmail = process.env.ADMIN_EMAIL?.toLowerCase().trim();
    const role = adminEmail && adminEmail === email ? "admin" : "customer";

    const [created] = await db
      .insert(users)
      .values({
        email,
        passwordHash,
        fullName: parsed.data.fullName.trim(),
        role,
      })
      .returning({
        id: users.id,
        email: users.email,
        role: users.role,
        fullName: users.fullName,
      });

    await db.insert(carts).values({ userId: created.id }).onConflictDoNothing();

    const token = signAuthToken({
      userId: created.id,
      email: created.email,
      role: created.role,
    });

    return ok({ token, user: created }, { status: 201 });
  } catch (error) {
    if (isUniqueViolation(error)) {
      return badRequest("Email already in use");
    }

    return serverError();
  }
}
