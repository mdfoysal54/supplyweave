import { prisma } from "@/lib/prisma";
import { PageHeader, Card, Table, Badge } from "@/components/ui";
import { createSupplier } from "@/actions/suppliers";

export default async function SuppliersPage() {
  const suppliers = await prisma.supplier.findMany({ orderBy: { createdAt: "desc" } });

  return (
    <div>
      <PageHeader
        title="Suppliers"
        description="Vendor master data, performance, and documents."
      />

      <div className="grid lg:grid-cols-3 gap-6">
        <Card className="p-4 lg:col-span-2">
          <Table>
            <thead>
              <tr className="text-left text-xs text-slate-500 border-b border-slate-100">
                <th className="py-2 font-medium">Code</th>
                <th className="py-2 font-medium">Company</th>
                <th className="py-2 font-medium">Country</th>
                <th className="py-2 font-medium">Terms</th>
                <th className="py-2 font-medium">Lead time</th>
                <th className="py-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {suppliers.map((s) => (
                <tr key={s.id} className="border-b border-slate-50 text-slate-700">
                  <td className="py-2.5 font-mono text-xs text-slate-500">{s.supplierCode}</td>
                  <td className="py-2.5 font-medium text-slate-900">{s.companyName}</td>
                  <td className="py-2.5">{s.country ?? "—"}</td>
                  <td className="py-2.5">{s.paymentTerms ?? "—"}</td>
                  <td className="py-2.5">{s.leadTimeDays ? `${s.leadTimeDays} days` : "—"}</td>
                  <td className="py-2.5">
                    <Badge tone={s.isActive ? "green" : "slate"}>
                      {s.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </td>
                </tr>
              ))}
              {suppliers.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-sm text-slate-400">
                    No suppliers yet — add your first one.
                  </td>
                </tr>
              )}
            </tbody>
          </Table>
        </Card>

        <Card className="p-4 h-fit">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">Add Supplier</h2>
          <form action={createSupplier} className="space-y-3">
            <Field name="companyName" label="Company name" required />
            <Field name="contactPerson" label="Contact person" />
            <Field name="email" label="Email" type="email" />
            <Field name="phone" label="Phone" />
            <Field name="country" label="Country" />
            <Field name="paymentTerms" label="Payment terms" placeholder="e.g. Net 30" />
            <Field name="leadTimeDays" label="Lead time (days)" type="number" />
            <button
              type="submit"
              className="w-full rounded-md bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium py-2 transition-colors"
            >
              Save supplier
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
        className="w-full rounded-md border border-slate-200 px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-500"
      />
    </div>
  );
}
