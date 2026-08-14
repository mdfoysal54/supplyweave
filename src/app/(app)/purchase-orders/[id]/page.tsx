import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { PageHeader, Card, Table, Badge } from "@/components/ui";
import ReceiveGoodsForm from "@/components/ReceiveGoodsForm";

export default async function PurchaseOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const [po, warehouse] = await Promise.all([
    prisma.purchaseOrder.findUnique({
      where: { id },
      include: {
        supplier: true,
        lines: { include: { product: true } },
        goodsReceipts: { include: { lines: true }, orderBy: { receivedAt: "desc" } },
      },
    }),
    prisma.warehouse.findFirst({ where: { code: "WH-MAIN" } }),
  ]);

  if (!po || !warehouse) notFound();

  return (
    <div>
      <PageHeader
        title={po.poNumber}
        description={`Supplier: ${po.supplier.companyName} · ${po.currency}`}
        action={
          <Badge tone={po.status === "FULLY_RECEIVED" ? "green" : po.status === "PARTIALLY_RECEIVED" ? "amber" : "slate"}>
            {po.status.replaceAll("_", " ")}
          </Badge>
        }
      />

      <div className="grid lg:grid-cols-3 gap-6">
        <Card className="p-4 lg:col-span-2">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">Order lines</h2>
          <Table>
            <thead>
              <tr className="text-left text-xs text-slate-500 border-b border-slate-100">
                <th className="py-2 font-medium">Product</th>
                <th className="py-2 font-medium">Ordered</th>
                <th className="py-2 font-medium">Received</th>
                <th className="py-2 font-medium">Unit cost</th>
                <th className="py-2 font-medium">Line total</th>
              </tr>
            </thead>
            <tbody>
              {po.lines.map((l) => (
                <tr key={l.id} className="border-b border-slate-50 text-slate-700">
                  <td className="py-2.5">
                    <div className="font-medium text-slate-900">{l.product.name}</div>
                    <div className="text-xs text-slate-500 font-mono">{l.product.sku}</div>
                  </td>
                  <td className="py-2.5">{l.quantity.toString()}</td>
                  <td className="py-2.5">{l.receivedQty.toString()}</td>
                  <td className="py-2.5">${l.unitCost.toString()}</td>
                  <td className="py-2.5">${(Number(l.quantity) * Number(l.unitCost)).toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </Table>

          <div className="mt-6">
            <h2 className="text-sm font-semibold text-slate-900 mb-3">Goods receipts</h2>
            {po.goodsReceipts.length === 0 ? (
              <p className="text-sm text-slate-400">No receipts posted yet.</p>
            ) : (
              <ul className="space-y-2">
                {po.goodsReceipts.map((g) => (
                  <li key={g.id} className="text-sm border border-slate-100 rounded-md p-3">
                    <div className="flex justify-between">
                      <span className="font-mono text-xs text-slate-500">{g.grnNumber}</span>
                      <span className="text-xs text-slate-500">
                        {g.receivedAt.toLocaleString()}
                      </span>
                    </div>
                    <div className="text-slate-600 mt-1">
                      {g.lines.length} line(s) received — inventory and ledger updated automatically.
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Card>

        <Card className="p-4 h-fit">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">Receive goods</h2>
          <p className="text-xs text-slate-500 mb-3">
            Receiving into {warehouse.name} increments on-hand stock, logs a stock movement, and posts
            a balanced journal entry (Debit Inventory / Credit Accounts Payable).
          </p>
          <ReceiveGoodsForm
            poId={po.id}
            warehouseId={warehouse.id}
            lines={po.lines.map((l) => ({
              id: l.id,
              productId: l.productId,
              productName: l.product.name,
              quantity: l.quantity.toString(),
              receivedQty: l.receivedQty.toString(),
              unitCost: l.unitCost.toString(),
            }))}
          />
        </Card>
      </div>
    </div>
  );
}
