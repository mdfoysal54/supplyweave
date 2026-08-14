import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";

// Standard chart-of-accounts codes seeded by prisma/seed.ts.
// Keeping these as constants means every module posts to the same accounts.
export const ACCOUNTS = {
  INVENTORY: "1200",
  ACCOUNTS_PAYABLE: "2100",
  ACCOUNTS_RECEIVABLE: "1100",
  CASH: "1000",
  SALES_REVENUE: "4000",
  TAX_PAYABLE: "2200",
  COGS: "5000",
  BANK_CHARGES_EXPENSE: "5100",
  INVENTORY_ADJUSTMENT: "5200",
} as const;

type Line = { accountCode: string; debit?: number; credit?: number };

/**
 * Posts a balanced journal entry. Throws if debits != credits so the ledger
 * can never go out of balance — this is the single choke point every
 * operational module (PO receipt, invoice, payment, adjustment...) calls
 * through, per the "no accounting entry should ever leave the ledger
 * unbalanced" requirement.
 */
export async function postJournalEntry(params: {
  memo: string;
  sourceType: string;
  sourceId: string;
  lines: Line[];
  tx?: Prisma.TransactionClient;
}) {
  const db = params.tx ?? prisma;

  const totalDebit = params.lines.reduce((s, l) => s + (l.debit ?? 0), 0);
  const totalCredit = params.lines.reduce((s, l) => s + (l.credit ?? 0), 0);

  if (Math.abs(totalDebit - totalCredit) > 0.005) {
    throw new Error(
      `Unbalanced journal entry for ${params.sourceType} ${params.sourceId}: ` +
        `debit ${totalDebit} != credit ${totalCredit}`
    );
  }

  const accounts = await db.account.findMany({
    where: { code: { in: params.lines.map((l) => l.accountCode) } },
  });
  const byCode = new Map(accounts.map((a) => [a.code, a]));

  const entryNumber = `JE-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

  return db.journalEntry.create({
    data: {
      entryNumber,
      memo: params.memo,
      sourceType: params.sourceType,
      sourceId: params.sourceId,
      lines: {
        create: params.lines.map((l) => {
          const account = byCode.get(l.accountCode);
          if (!account) {
            throw new Error(`Unknown account code ${l.accountCode}. Run the seed script.`);
          }
          return {
            accountId: account.id,
            debit: l.debit ?? 0,
            credit: l.credit ?? 0,
          };
        }),
      },
    },
    include: { lines: true },
  });
}

export function nextDocNumber(prefix: string) {
  const stamp = Date.now().toString().slice(-8);
  const rand = Math.floor(Math.random() * 90 + 10);
  return `${prefix}-${stamp}${rand}`;
}
