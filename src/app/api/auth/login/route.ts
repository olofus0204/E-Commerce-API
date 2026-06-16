import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { badRequest, unauthorized, ok, serverError } from "@/lib/api";
import { signAuthToken, verifyPassword } from "@/lib/auth";

const loginSchema = z.object({
  email: z.string().email().max(255),
  password: z.string().min(1).max(128),
});

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return badRequest("Invalid JSON body");
  }

  const parsed = loginSchema.safeParse(body);

  if (!parsed.success) {
    return badRequest("Invalid request body", parsed.error.flatten());
  }

  const email = parsed.data.email.toLowerCase().trim();

  try {
    const user = await db.query.users.findFirst({
      where: eq(users.email, email),
      columns: {
        id: true,
        email: true,
        role: true,
        fullName: true,
        passwordHash: true,
      },
    });

    if (!user) {
      return unauthorized("Invalid credentials");
    }

    const validPassword = await verifyPassword(parsed.data.password, user.passwordHash);
    if (!validPassword) {
      return unauthorized("Invalid credentials");
    }

    const token = signAuthToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    return ok({
      token,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        fullName: user.fullName,
      },
    });
  } catch {
    return serverError();
  }
}
