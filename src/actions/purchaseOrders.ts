"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUser, requireRole, recordAudit } from "@/lib/auth";
import { nextDocNumber, postJournalEntry, ACCOUNTS } from "@/lib/accounting";

const lineSchema = z.object({
  productId: z.string().min(1),
  quantity: z.coerce.number().positive(),
  unitCost: z.coerce.number().nonnegative(),
});

const poSchema = z.object({
  supplierId: z.string().min(1),
  currency: z.string().min(1).default("USD"),
  lines: z.array(lineSchema).min(1),
});

export async function createPurchaseOrder(input: {
  supplierId: string;
  currency: string;
  lines: { productId: string; quantity: number; unitCost: number }[];
}) {
  const session = await requireUser();
  requireRole(session, ["ADMIN", "PROCUREMENT_MANAGER", "DEPARTMENT_HEAD"]);

  const parsed = poSchema.parse(input);
  const grandTotal = parsed.lines.reduce((s, l) => s + l.quantity * l.unitCost, 0);

  const po = await prisma.purchaseOrder.create({
    data: {
      poNumber: nextDocNumber("PO"),
      supplierId: parsed.supplierId,
      createdById: session.sub,
      currency: parsed.currency,
      status: "APPROVED",
      grandTotal,
      lines: {
        create: parsed.lines.map((l) => ({
          productId: l.productId,
          quantity: l.quantity,
          unitCost: l.unitCost,
        })),
      },
    },
    include: { lines: true },
  });

  await recordAudit({
    userId: session.sub,
    action: "CREATE",
    entityType: "PurchaseOrder",
    entityId: po.id,
    changes: { poNumber: po.poNumber, grandTotal },
  });

  revalidatePath("/purchase-orders");
  return po;
}

const receiveSchema = z.object({
  poId: z.string().min(1),
  warehouseId: z.string().min(1),
  lines: z.array(
    z.object({
      poLineId: z.string().min(1),
      productId: z.string().min(1),
      quantityOk: z.coerce.number().nonnegative(),
      quantityDamaged: z.coerce.number().nonnegative().default(0),
      unitCost: z.coerce.number().nonnegative(),
    })
  ),
});

/**
 * Goods Receipt Note: this is the module-boundary-crossing operation the
 * brief calls out explicitly — "when goods arrive, validate PO, update
 * inventory, generate accounting entries, generate stock movement, update
 * supplier balance" all happen atomically in one transaction.
 */
export async function receiveGoodsAgainstPO(input: z.infer<typeof receiveSchema>) {
  const session = await requireUser();
  requireRole(session, ["ADMIN", "WAREHOUSE_MANAGER"]);

  const parsed = receiveSchema.parse(input);

  const po = await prisma.purchaseOrder.findUnique({
    where: { id: parsed.poId },
    include: { lines: true, supplier: true },
  });
  if (!po) throw new Error("Purchase order not found");
  if (po.status === "CANCELLED") throw new Error("Cannot receive against a cancelled PO");

  const result = await prisma.$transaction(async (tx) => {
    const grn = await tx.goodsReceiptNote.create({
      data: {
        grnNumber: nextDocNumber("GRN"),
        poId: po.id,
        warehouseId: parsed.warehouseId,
        lines: {
          create: parsed.lines.map((l) => ({
            productId: l.productId,
            quantityOk: l.quantityOk,
            quantityDamaged: l.quantityDamaged,
            unitCost: l.unitCost,
          })),
        },
      },
    });

    let receiptValue = 0;

    for (const line of parsed.lines) {
      // 1. Update inventory on-hand
      await tx.stockItem.upsert({
        where: {
          productId_warehouseId: {
            productId: line.productId,
            warehouseId: parsed.warehouseId,
          },
        },
        update: { onHand: { increment: line.quantityOk } },
        create: {
          productId: line.productId,
          warehouseId: parsed.warehouseId,
          onHand: line.quantityOk,
        },
      });

      // 2. Stock movement (audit trail of physical inventory changes)
      await tx.stockMovement.create({
        data: {
          productId: line.productId,
          warehouseId: parsed.warehouseId,
          type: "RECEIPT",
          quantity: line.quantityOk,
          reference: po.poNumber,
        },
      });

      // 3. Update PO line received quantity
      await tx.pOLine.update({
        where: { id: line.poLineId },
        data: { receivedQty: { increment: line.quantityOk } },
      });

      receiptValue += line.quantityOk * line.unitCost;
    }

    // 4. Determine new PO status (partially vs fully received)
    const updatedLines = await tx.pOLine.findMany({ where: { poId: po.id } });
    const fullyReceived = updatedLines.every((l) => Number(l.receivedQty) >= Number(l.quantity));
    await tx.purchaseOrder.update({
      where: { id: po.id },
      data: { status: fullyReceived ? "FULLY_RECEIVED" : "PARTIALLY_RECEIVED" },
    });

    // 5. Accounting: Debit Inventory, Credit Accounts Payable (balanced automatically)
    if (receiptValue > 0) {
      await postJournalEntry({
        memo: `Goods receipt against ${po.poNumber} from ${po.supplier.companyName}`,
        sourceType: "GoodsReceiptNote",
        sourceId: grn.id,
        tx,
        lines: [
          { accountCode: ACCOUNTS.INVENTORY, debit: receiptValue },
          { accountCode: ACCOUNTS.ACCOUNTS_PAYABLE, credit: receiptValue },
        ],
      });
    }

    return grn;
  });

  await recordAudit({
    userId: session.sub,
    action: "RECEIVE",
    entityType: "GoodsReceiptNote",
    entityId: result.id,
    changes: { poId: po.id },
  });

  revalidatePath("/purchase-orders");
  revalidatePath(`/purchase-orders/${po.id}`);
  revalidatePath("/products");
  revalidatePath("/accounting");

  return result;
}
