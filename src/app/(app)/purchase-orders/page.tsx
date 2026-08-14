import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { PageHeader, Card, Table, Badge } from "@/components/ui";
import NewPurchaseOrderForm from "@/components/NewPurchaseOrderForm";

export default async function PurchaseOrdersPage() {
  const [pos, suppliers, products] = await Promise.all([
    prisma.purchaseOrder.findMany({
      orderBy: { createdAt: "desc" },
      include: { supplier: true, lines: true },
    }),
    prisma.supplier.findMany({ where: { isActive: true } }),
    prisma.product.findMany({ where: { isActive: true } }),
  ]);

  return (
    <div>
      <PageHeader
        title="Purchase Orders"
        description="Draft, approve, and receive goods — inventory and accounting update automatically on receipt."
      />

      <div className="grid lg:grid-cols-3 gap-6">
        <Card className="p-4 lg:col-span-2">
          <Table>
            <thead>
              <tr className="text-left text-xs text-slate-500 border-b border-slate-100">
                <th className="py-2 font-medium">PO #</th>
                <th className="py-2 font-medium">Supplier</th>
                <th className="py-2 font-medium">Lines</th>
                <th className="py-2 font-medium">Total</th>
                <th className="py-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {pos.map((po) => (
                <tr key={po.id} className="border-b border-slate-50 text-slate-700">
                  <td className="py-2.5">
                    <Link href={`/purchase-orders/${po.id}`} className="font-mono text-xs text-teal-700 hover:underline">
                      {po.poNumber}
                    </Link>
                  </td>
                  <td className="py-2.5 font-medium text-slate-900">{po.supplier.companyName}</td>
                  <td className="py-2.5">{po.lines.length}</td>
                  <td className="py-2.5">${po.grandTotal.toString()}</td>
                  <td className="py-2.5">
                    <Badge tone={po.status === "FULLY_RECEIVED" ? "green" : po.status === "PARTIALLY_RECEIVED" ? "amber" : "slate"}>
                      {po.status.replaceAll("_", " ")}
                    </Badge>
                  </td>
                </tr>
              ))}
              {pos.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-sm text-slate-400">
                    No purchase orders yet.
                  </td>
                </tr>
              )}
            </tbody>
          </Table>
        </Card>

        <Card className="p-4 h-fit">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">New Purchase Order</h2>
          {suppliers.length === 0 || products.length === 0 ? (
            <p className="text-sm text-slate-400">
              Add at least one supplier and one product first.
            </p>
          ) : (
            <NewPurchaseOrderForm
              suppliers={suppliers.map((s) => ({ id: s.id, companyName: s.companyName, currency: s.currency }))}
              products={products.map((p) => ({ id: p.id, sku: p.sku, name: p.name, costPrice: p.costPrice.toString() }))}
            />
          )}
        </Card>
      </div>
    </div>
  );
}
