import { prisma } from "@/lib/prisma";
import { PageHeader, Stat, Card, Badge } from "@/components/ui";
import Link from "next/link";

function money(n: number | string) {
  const num = typeof n === "string" ? parseFloat(n) : n;
  return num.toLocaleString(undefined, { style: "currency", currency: "USD" });
}

export default async function DashboardPage() {
  const [
    supplierCount,
    productCount,
    openPOs,
    lowStock,
    journalLines,
    recentPOs,
  ] = await Promise.all([
    prisma.supplier.count({ where: { isActive: true } }),
    prisma.product.count({ where: { isActive: true } }),
    prisma.purchaseOrder.count({
      where: { status: { in: ["APPROVED", "SENT", "CONFIRMED", "PARTIALLY_RECEIVED"] } },
    }),
    prisma.stockItem.findMany({
      include: { product: true },
      where: { product: { reorderLevel: { gt: 0 } } },
    }),
    prisma.journalLine.findMany({ include: { account: true } }),
    prisma.purchaseOrder.findMany({
      take: 5,
      orderBy: { createdAt: "desc" },
      include: { supplier: true },
    }),
  ]);

  const lowStockItems = lowStock.filter(
    (s) => Number(s.onHand) <= Number(s.product.reorderLevel)
  );

  const inventoryValue = journalLines
    .filter((l) => l.account.code === "1200")
    .reduce((s, l) => s + Number(l.debit) - Number(l.credit), 0);

  const payables = journalLines
    .filter((l) => l.account.code === "2100")
    .reduce((s, l) => s + Number(l.credit) - Number(l.debit), 0);

  return (
    <div>
      <PageHeader
        title="Executive Dashboard"
        description="Live figures across procurement, inventory, and accounting."
      />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <Stat label="Active Suppliers" value={String(supplierCount)} />
        <Stat label="Active Products" value={String(productCount)} />
        <Stat label="Open Purchase Orders" value={String(openPOs)} />
        <Stat label="Low Stock Alerts" value={String(lowStockItems.length)} />
      </div>

      <div className="grid grid-cols-2 gap-4 mb-6">
        <Stat label="Inventory Value (Ledger)" value={money(inventoryValue)} sub="From Account 1200" />
        <Stat label="Outstanding Payables" value={money(payables)} sub="From Account 2100" />
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <Card className="p-4">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">Recent Purchase Orders</h2>
          {recentPOs.length === 0 ? (
            <p className="text-sm text-slate-400">No purchase orders yet. Create one to see it here.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {recentPOs.map((po) => (
                <li key={po.id} className="py-2.5 flex items-center justify-between text-sm">
                  <div>
                    <Link href={`/purchase-orders/${po.id}`} className="font-medium text-slate-900 hover:text-teal-600">
                      {po.poNumber}
                    </Link>
                    <div className="text-xs text-slate-500">{po.supplier.companyName}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-slate-900">{money(po.grandTotal.toString())}</div>
                    <Badge tone={po.status === "FULLY_RECEIVED" ? "green" : "amber"}>
                      {po.status.replaceAll("_", " ")}
                    </Badge>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-4">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">Low Stock Alerts</h2>
          {lowStockItems.length === 0 ? (
            <p className="text-sm text-slate-400">Nothing below reorder level right now.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {lowStockItems.map((s) => (
                <li key={s.id} className="py-2.5 flex items-center justify-between text-sm">
                  <div>
                    <div className="font-medium text-slate-900">{s.product.name}</div>
                    <div className="text-xs text-slate-500">{s.product.sku}</div>
                  </div>
                  <Badge tone="red">
                    {s.onHand.toString()} on hand / reorder {s.product.reorderLevel.toString()}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
