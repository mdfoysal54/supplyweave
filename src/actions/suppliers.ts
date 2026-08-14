"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUser, requireRole, recordAudit } from "@/lib/auth";
import { nextDocNumber } from "@/lib/accounting";

const supplierSchema = z.object({
  companyName: z.string().min(1),
  contactPerson: z.string().optional(),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().optional(),
  country: z.string().optional(),
  currency: z.string().min(1).default("USD"),
  paymentTerms: z.string().optional(),
  leadTimeDays: z.coerce.number().int().nonnegative().optional(),
});

export async function createSupplier(formData: FormData) {
  const session = await requireUser();
  requireRole(session, ["ADMIN", "PROCUREMENT_MANAGER"]);

  const parsed = supplierSchema.parse({
    companyName: formData.get("companyName"),
    contactPerson: formData.get("contactPerson") || undefined,
    email: formData.get("email") || undefined,
    phone: formData.get("phone") || undefined,
    country: formData.get("country") || undefined,
    currency: formData.get("currency") || "USD",
    paymentTerms: formData.get("paymentTerms") || undefined,
    leadTimeDays: formData.get("leadTimeDays") || undefined,
  });

  const supplier = await prisma.supplier.create({
    data: {
      supplierCode: nextDocNumber("SUP"),
      ...parsed,
      email: parsed.email || undefined,
    },
  });

  await recordAudit({
    userId: session.sub,
    action: "CREATE",
    entityType: "Supplier",
    entityId: supplier.id,
    changes: parsed,
  });

  revalidatePath("/suppliers");
}
