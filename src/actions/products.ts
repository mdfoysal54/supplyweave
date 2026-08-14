"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUser, requireRole, recordAudit } from "@/lib/auth";

const productSchema = z.object({
  sku: z.string().min(1),
  name: z.string().min(1),
  category: z.string().optional(),
  unit: z.string().min(1).default("pcs"),
  costPrice: z.coerce.number().nonnegative().default(0),
  sellingPrice: z.coerce.number().nonnegative().default(0),
  reorderLevel: z.coerce.number().nonnegative().default(0),
  reorderQty: z.coerce.number().nonnegative().default(0),
});

export async function createProduct(formData: FormData) {
  const session = await requireUser();
  requireRole(session, ["ADMIN", "WAREHOUSE_MANAGER", "PROCUREMENT_MANAGER"]);

  const parsed = productSchema.parse({
    sku: formData.get("sku"),
    name: formData.get("name"),
    category: formData.get("category") || undefined,
    unit: formData.get("unit") || "pcs",
    costPrice: formData.get("costPrice") || 0,
    sellingPrice: formData.get("sellingPrice") || 0,
    reorderLevel: formData.get("reorderLevel") || 0,
    reorderQty: formData.get("reorderQty") || 0,
  });

  const product = await prisma.product.create({ data: parsed });

  const mainWarehouse = await prisma.warehouse.findFirst({ where: { code: "WH-MAIN" } });
  if (mainWarehouse) {
    await prisma.stockItem.create({
      data: { productId: product.id, warehouseId: mainWarehouse.id, onHand: 0 },
    });
  }

  await recordAudit({
    userId: session.sub,
    action: "CREATE",
    entityType: "Product",
    entityId: product.id,
    changes: parsed,
  });

  revalidatePath("/products");
}
