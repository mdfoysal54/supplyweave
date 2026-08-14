import Link from "next/link";
import { getSession } from "@/lib/auth";
import LogoutButton from "@/components/LogoutButton";

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: "grid" },
  { href: "/suppliers", label: "Suppliers", icon: "truck" },
  { href: "/products", label: "Products & Inventory", icon: "box" },
  { href: "/purchase-orders", label: "Purchase Orders", icon: "file" },
  { href: "/accounting", label: "Accounting", icon: "book" },
];

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <aside className="w-60 shrink-0 bg-slate-950 text-slate-300 flex flex-col">
        <div className="h-16 flex items-center gap-2 px-5 border-b border-slate-800">
          <div className="h-8 w-8 rounded-md bg-teal-500/10 text-teal-400 flex items-center justify-center text-sm font-semibold">
            SW
          </div>
          <span className="font-semibold text-slate-100 text-sm">SupplyWeave</span>
        </div>
        <nav className="flex-1 px-3 py-4 space-y-1">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm text-slate-400 hover:text-slate-100 hover:bg-slate-900 transition-colors"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-teal-500/70" />
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="p-3 border-t border-slate-800 text-xs text-slate-500">
          Role-based access · Audit logged
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 border-b border-slate-200 bg-white flex items-center justify-between px-6">
          <div className="text-sm text-slate-500">
            {new Date().toLocaleDateString(undefined, {
              weekday: "long",
              year: "numeric",
              month: "long",
              day: "numeric",
            })}
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right">
              <div className="text-sm font-medium text-slate-900">{session?.name}</div>
              <div className="text-xs text-slate-500">{session?.role.replaceAll("_", " ")}</div>
            </div>
            <LogoutButton />
          </div>
        </header>
        <main className="flex-1 p-6 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}
