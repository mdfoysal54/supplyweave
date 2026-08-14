import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { verifyPassword, createSession, recordAudit } from "@/lib/auth";

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

// Very small in-memory rate limiter per process — for production, back this
// with Redis so it works across multiple server instances.
const attempts = new Map<string, { count: number; resetAt: number }>();
const MAX_ATTEMPTS = 5;
const WINDOW_MS = 10 * 60 * 1000;

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") ?? "local";
  const bucket = attempts.get(ip);
  const now = Date.now();
  if (bucket && bucket.resetAt > now && bucket.count >= MAX_ATTEMPTS) {
    return NextResponse.json(
      { error: "Too many login attempts. Try again later." },
      { status: 429 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid email or password format" }, { status: 400 });
  }

  const { email, password } = parsed.data;
  const user = await prisma.user.findUnique({ where: { email } });

  const fail = () => {
    const next = bucket && bucket.resetAt > now ? bucket.count + 1 : 1;
    attempts.set(ip, { count: next, resetAt: now + WINDOW_MS });
    return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
  };

  if (!user || !user.isActive) return fail();

  const ok = await verifyPassword(password, user.passwordHash);
  if (!ok) return fail();

  attempts.delete(ip);

  await createSession({
    sub: user.id,
    email: user.email,
    role: user.role,
    name: user.name,
  });

  await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });

  await recordAudit({
    userId: user.id,
    action: "LOGIN",
    entityType: "User",
    entityId: user.id,
  });

  return NextResponse.json({ ok: true, user: { name: user.name, role: user.role } });
}
