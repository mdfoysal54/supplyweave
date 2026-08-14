import { prisma } from "@/lib/prisma";
import { PageHeader, Card, Table, Badge } from "@/components/ui";

export default async function AccountingPage() {
  const [accounts, entries] = await Promise.all([
    prisma.account.findMany({
      include: { journalLines: true },
      orderBy: { code: "asc" },
    }),
    prisma.journalEntry.findMany({
      include: { lines: { include: { account: true } } },
      orderBy: { entryDate: "desc" },
      take: 20,
    }),
  ]);

  const rows = accounts.map((a) => {
    const debit = a.journalLines.reduce((s, l) => s + Number(l.debit), 0);
    const credit = a.journalLines.reduce((s, l) => s + Number(l.credit), 0);
    return { ...a, debit, credit, balance: debit - credit };
  });

  const totalDebit = rows.reduce((s, r) => s + r.debit, 0);
  const totalCredit = rows.reduce((s, r) => s + r.credit, 0);
  const isBalanced = Math.abs(totalDebit - totalCredit) < 0.01;

  return (
    <div>
      <PageHeader
        title="Accounting"
        description="Chart of accounts, trial balance, and journal entries. Every transaction posts here automatically."
      />

      <div className="grid lg:grid-cols-2 gap-6">
        <Card className="p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-slate-900">Trial Balance</h2>
            <Badge tone={isBalanced ? "green" : "red"}>
              {isBalanced ? "Balanced" : "Out of balance"}
            </Badge>
          </div>
          <Table>
            <thead>
              <tr className="text-left text-xs text-slate-500 border-b border-slate-100">
                <th className="py-2 font-medium">Code</th>
                <th className="py-2 font-medium">Account</th>
                <th className="py-2 font-medium text-right">Debit</th>
                <th className="py-2 font-medium text-right">Credit</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-slate-50 text-slate-700">
                  <td className="py-2 font-mono text-xs text-slate-500">{r.code}</td>
                  <td className="py-2">{r.name}</td>
                  <td className="py-2 text-right">{r.debit ? `$${r.debit.toFixed(2)}` : "—"}</td>
                  <td className="py-2 text-right">{r.credit ? `$${r.credit.toFixed(2)}` : "—"}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="font-semibold text-slate-900">
                <td className="py-2" colSpan={2}>
                  Total
                </td>
                <td className="py-2 text-right">${totalDebit.toFixed(2)}</td>
                <td className="py-2 text-right">${totalCredit.toFixed(2)}</td>
              </tr>
            </tfoot>
          </Table>
        </Card>

        <Card className="p-4">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">Recent Journal Entries</h2>
          {entries.length === 0 ? (
            <p className="text-sm text-slate-400">
              No journal entries yet — they post automatically when you receive goods against a
              purchase order.
            </p>
          ) : (
            <ul className="space-y-3">
              {entries.map((e) => (
                <li key={e.id} className="border border-slate-100 rounded-md p-3 text-sm">
                  <div className="flex justify-between text-xs text-slate-500 mb-1.5">
                    <span className="font-mono">{e.entryNumber}</span>
                    <span>{e.entryDate.toLocaleDateString()}</span>
                  </div>
                  <div className="text-slate-700 mb-1.5">{e.memo}</div>
                  <ul className="space-y-0.5">
                    {e.lines.map((l) => (
                      <li key={l.id} className="flex justify-between text-xs text-slate-500">
                        <span>{l.account.name}</span>
                        <span>
                          {Number(l.debit) > 0 ? `Dr $${l.debit.toString()}` : `Cr $${l.credit.toString()}`}
                        </span>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
