import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser, requireRole, recordAudit } from "@/lib/auth";
import { z } from "zod";

export async function GET(req: NextRequest) {
  await requireUser();
  const { searchParams } = new URL(req.url);
  const page = Math.max(1, Number(searchParams.get("page") ?? 1));
  const pageSize = Math.min(100, Number(searchParams.get("pageSize") ?? 20));
  const q = searchParams.get("q") ?? undefined;

  const where = q ? { name: { contains: q, mode: "insensitive" as const } } : {};

  const [items, total] = await Promise.all([
    prisma.product.findMany({
      where,
      skip: (page - 1) * pageSize,
      take: pageSize,
      orderBy: { createdAt: "desc" },
      include: { stock: true },
    }),
    prisma.product.count({ where }),
  ]);

  return NextResponse.json({ items, total, page, pageSize });
}

const createSchema = z.object({
  sku: z.string().min(1),
  name: z.string().min(1),
  category: z.string().optional(),
  unit: z.string().default("pcs"),
  costPrice: z.number().nonnegative().default(0),
  sellingPrice: z.number().nonnegative().default(0),
});

export async function POST(req: NextRequest) {
  const session = await requireUser();
  requireRole(session, ["ADMIN", "WAREHOUSE_MANAGER", "PROCUREMENT_MANAGER"]);

  const body = await req.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const product = await prisma.product.create({ data: parsed.data });

  await recordAudit({
    userId: session.sub,
    action: "CREATE",
    entityType: "Product",
    entityId: product.id,
    changes: parsed.data,
  });

  return NextResponse.json(product, { status: 201 });
}
