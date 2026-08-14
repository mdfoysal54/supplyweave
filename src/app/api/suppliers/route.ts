import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser, requireRole, recordAudit } from "@/lib/auth";
import { nextDocNumber } from "@/lib/accounting";
import { z } from "zod";

export async function GET(req: NextRequest) {
  await requireUser();
  const { searchParams } = new URL(req.url);
  const page = Math.max(1, Number(searchParams.get("page") ?? 1));
  const pageSize = Math.min(100, Number(searchParams.get("pageSize") ?? 20));
  const q = searchParams.get("q") ?? undefined;

  const where = q
    ? { companyName: { contains: q, mode: "insensitive" as const } }
    : {};

  const [items, total] = await Promise.all([
    prisma.supplier.findMany({
      where,
      skip: (page - 1) * pageSize,
      take: pageSize,
      orderBy: { createdAt: "desc" },
    }),
    prisma.supplier.count({ where }),
  ]);

  return NextResponse.json({ items, total, page, pageSize });
}

const createSchema = z.object({
  companyName: z.string().min(1),
  contactPerson: z.string().optional(),
  email: z.string().email().optional(),
  country: z.string().optional(),
  currency: z.string().default("USD"),
});

export async function POST(req: NextRequest) {
  const session = await requireUser();
  requireRole(session, ["ADMIN", "PROCUREMENT_MANAGER"]);

  const body = await req.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const supplier = await prisma.supplier.create({
    data: { supplierCode: nextDocNumber("SUP"), ...parsed.data },
  });

  await recordAudit({
    userId: session.sub,
    action: "CREATE",
    entityType: "Supplier",
    entityId: supplier.id,
    changes: parsed.data,
  });

  return NextResponse.json(supplier, { status: 201 });
}
