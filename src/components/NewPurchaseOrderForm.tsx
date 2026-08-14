"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createPurchaseOrder } from "@/actions/purchaseOrders";

type Supplier = { id: string; companyName: string; currency: string };
type Product = { id: string; sku: string; name: string; costPrice: string };

export default function NewPurchaseOrderForm({
  suppliers,
  products,
}: {
  suppliers: Supplier[];
  products: Product[];
}) {
  const router = useRouter();
  const [supplierId, setSupplierId] = useState(suppliers[0]?.id ?? "");
  const [lines, setLines] = useState([
    { productId: products[0]?.id ?? "", quantity: 1, unitCost: Number(products[0]?.costPrice ?? 0) },
  ]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function updateLine(idx: number, patch: Partial<(typeof lines)[number]>) {
    setLines((prev) => prev.map((l, i) => (i === idx ? { ...l, ...patch } : l)));
  }

  function addLine() {
    setLines((prev) => [
      ...prev,
      { productId: products[0]?.id ?? "", quantity: 1, unitCost: Number(products[0]?.costPrice ?? 0) },
    ]);
  }

  function removeLine(idx: number) {
    setLines((prev) => prev.filter((_, i) => i !== idx));
  }

  const total = lines.reduce((s, l) => s + l.quantity * l.unitCost, 0);

  async function onSubmit() {
    setSubmitting(true);
    setError(null);
    try {
      if (!supplierId || lines.length === 0) throw new Error("Add a supplier and at least one line");
      const supplier = suppliers.find((s) => s.id === supplierId);
      await createPurchaseOrder({
        supplierId,
        currency: supplier?.currency ?? "USD",
        lines,
      });
      router.refresh();
      setLines([{ productId: products[0]?.id ?? "", quantity: 1, unitCost: Number(products[0]?.costPrice ?? 0) }]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to create purchase order");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-xs font-medium text-slate-500 mb-1">Supplier</label>
        <select
          value={supplierId}
          onChange={(e) => setSupplierId(e.target.value)}
          className="w-full rounded-md border border-slate-200 px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-teal-500/40"
        >
          {suppliers.map((s) => (
            <option key={s.id} value={s.id}>
              {s.companyName}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-2">
        {lines.map((line, idx) => (
          <div key={idx} className="flex items-center gap-2">
            <select
              value={line.productId}
              onChange={(e) => {
                const p = products.find((pr) => pr.id === e.target.value);
                updateLine(idx, { productId: e.target.value, unitCost: Number(p?.costPrice ?? 0) });
              }}
              className="flex-1 rounded-md border border-slate-200 px-2 py-1.5 text-sm"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.sku} — {p.name}
                </option>
              ))}
            </select>
            <input
              type="number"
              min={0.01}
              step="0.01"
              value={line.quantity}
              onChange={(e) => updateLine(idx, { quantity: Number(e.target.value) })}
              className="w-20 rounded-md border border-slate-200 px-2 py-1.5 text-sm"
              placeholder="Qty"
            />
            <input
              type="number"
              min={0}
              step="0.01"
              value={line.unitCost}
              onChange={(e) => updateLine(idx, { unitCost: Number(e.target.value) })}
              className="w-24 rounded-md border border-slate-200 px-2 py-1.5 text-sm"
              placeholder="Unit cost"
            />
            <button
              type="button"
              onClick={() => removeLine(idx)}
              className="text-slate-400 hover:text-red-500 text-sm px-1"
            >
              ✕
            </button>
          </div>
        ))}
        <button
          type="button"
          onClick={addLine}
          className="text-xs text-teal-600 hover:text-teal-700 font-medium"
        >
          + Add line
        </button>
      </div>

      <div className="flex items-center justify-between pt-2 border-t border-slate-100">
        <span className="text-sm text-slate-500">Grand total</span>
        <span className="text-sm font-semibold text-slate-900">${total.toFixed(2)}</span>
      </div>

      {error && <p className="text-xs text-red-500">{error}</p>}

      <button
        onClick={onSubmit}
        disabled={submitting || !supplierId}
        className="w-full rounded-md bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-medium py-2 transition-colors"
      >
        {submitting ? "Creating..." : "Create purchase order"}
      </button>
    </div>
  );
}
