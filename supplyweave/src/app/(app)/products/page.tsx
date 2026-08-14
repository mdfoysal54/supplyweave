import { prisma } from "@/lib/prisma";
import { PageHeader, Card, Table, Badge } from "@/components/ui";
import { createProduct } from "@/actions/products";

export default async function ProductsPage() {
  const products = await prisma.product.findMany({
    orderBy: { createdAt: "desc" },
    include: { stock: true },
  });

  return (
    <div>
      <PageHeader
        title="Products & Inventory"
        description="Product master data and real-time stock across warehouses."
      />

      <div className="grid lg:grid-cols-3 gap-6">
        <Card className="p-4 lg:col-span-2">
          <Table>
            <thead>
              <tr className="text-left text-xs text-slate-500 border-b border-slate-100">
                <th className="py-2 font-medium">SKU</th>
                <th className="py-2 font-medium">Name</th>
                <th className="py-2 font-medium">Cost</th>
                <th className="py-2 font-medium">Price</th>
                <th className="py-2 font-medium">On hand</th>
                <th className="py-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => {
                const onHand = p.stock.reduce((s, st) => s + Number(st.onHand), 0);
                const low = onHand <= Number(p.reorderLevel) && Number(p.reorderLevel) > 0;
                return (
                  <tr key={p.id} className="border-b border-slate-50 text-slate-700">
                    <td className="py-2.5 font-mono text-xs text-slate-500">{p.sku}</td>
                    <td className="py-2.5 font-medium text-slate-900">{p.name}</td>
                    <td className="py-2.5">${p.costPrice.toString()}</td>
                    <td className="py-2.5">${p.sellingPrice.toString()}</td>
                    <td className="py-2.5">{onHand} {p.unit}</td>
                    <td className="py-2.5">
                      <Badge tone={low ? "red" : "green"}>{low ? "Low stock" : "OK"}</Badge>
                    </td>
                  </tr>
                );
              })}
              {products.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-sm text-slate-400">
                    No products yet — add your first one.
                  </td>
                </tr>
              )}
            </tbody>
          </Table>
        </Card>

        <Card className="p-4 h-fit">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">Add Product</h2>
          <form action={createProduct} className="space-y-3">
            <Field name="sku" label="SKU" required />
            <Field name="name" label="Name" required />
            <Field name="category" label="Category" />
            <Field name="unit" label="Unit" placeholder="pcs" />
            <div className="grid grid-cols-2 gap-2">
              <Field name="costPrice" label="Cost price" type="number" />
              <Field name="sellingPrice" label="Selling price" type="number" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Field name="reorderLevel" label="Reorder level" type="number" />
              <Field name="reorderQty" label="Reorder qty" type="number" />
            </div>
            <button
              type="submit"
              className="w-full rounded-md bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium py-2 transition-colors"
            >
              Save product
            </button>
          </form>
        </Card>
      </div>
    </div>
  );
}

function Field({
  name,
  label,
  type = "text",
  required,
  placeholder,
}: {
  name: string;
  label: string;
  type?: string;
  required?: boolean;
  placeholder?: string;
}) {
  return (
    <div>
      <label className="block text-xs font-medium text-slate-500 mb-1">{label}</label>
      <input
        name={name}
        type={type}
        required={required}
        placeholder={placeholder}
        step={type === "number" ? "0.01" : undefined}
        className="w-full rounded-md border border-slate-200 px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-500"
      />
    </div>
  );
}
