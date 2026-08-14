"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { receiveGoodsAgainstPO } from "@/actions/purchaseOrders";

type POLine = {
  id: string;
  productId: string;
  productName: string;
  quantity: string;
  receivedQty: string;
  unitCost: string;
};

export default function ReceiveGoodsForm({
  poId,
  warehouseId,
  lines,
}: {
  poId: string;
  warehouseId: string;
  lines: POLine[];
}) {
  const router = useRouter();
  const openLines = lines.filter((l) => Number(l.receivedQty) < Number(l.quantity));
  const [qty, setQty] = useState<Record<string, number>>(
    Object.fromEntries(openLines.map((l) => [l.id, Number(l.quantity) - Number(l.receivedQty)]))
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (openLines.length === 0) {
    return <p className="text-sm text-slate-400">All lines fully received.</p>;
  }

  async function onSubmit() {
    setSubmitting(true);
    setError(null);
    try {
      await receiveGoodsAgainstPO({
        poId,
        warehouseId,
        lines: openLines
          .filter((l) => (qty[l.id] ?? 0) > 0)
          .map((l) => ({
            poLineId: l.id,
            productId: l.productId,
            quantityOk: qty[l.id] ?? 0,
            quantityDamaged: 0,
            unitCost: Number(l.unitCost),
          })),
      });
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to receive goods");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-3">
      {openLines.map((l) => (
        <div key={l.id} className="flex items-center justify-between gap-3 text-sm">
          <div>
            <div className="font-medium text-slate-900">{l.productName}</div>
            <div className="text-xs text-slate-500">
              Ordered {l.quantity} · Received {l.receivedQty}
            </div>
          </div>
          <input
            type="number"
            min={0}
            max={Number(l.quantity) - Number(l.receivedQty)}
            step="0.01"
            value={qty[l.id] ?? 0}
            onChange={(e) => setQty((prev) => ({ ...prev, [l.id]: Number(e.target.value) }))}
            className="w-24 rounded-md border border-slate-200 px-2 py-1.5 text-sm"
          />
        </div>
      ))}

      {error && <p className="text-xs text-red-500">{error}</p>}

      <button
        onClick={onSubmit}
        disabled={submitting}
        className="w-full rounded-md bg-teal-600 hover:bg-teal-500 disabled:opacity-60 text-white text-sm font-medium py-2 transition-colors"
      >
        {submitting ? "Posting receipt..." : "Receive goods & post to accounts"}
      </button>
    </div>
  );
}
