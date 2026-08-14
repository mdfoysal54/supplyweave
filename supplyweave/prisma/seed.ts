import { PrismaClient, AccountType, RoleName } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding SupplyWeave ERP...");

  // ---- Chart of Accounts ----
  const accounts: { code: string; name: string; type: AccountType }[] = [
    { code: "1000", name: "Cash and Bank", type: AccountType.ASSET },
    { code: "1100", name: "Accounts Receivable", type: AccountType.ASSET },
    { code: "1200", name: "Inventory", type: AccountType.ASSET },
    { code: "2100", name: "Accounts Payable", type: AccountType.LIABILITY },
    { code: "2200", name: "Tax Payable", type: AccountType.LIABILITY },
    { code: "3000", name: "Retained Earnings", type: AccountType.EQUITY },
    { code: "4000", name: "Sales Revenue", type: AccountType.REVENUE },
    { code: "5000", name: "Cost of Goods Sold", type: AccountType.EXPENSE },
    { code: "5100", name: "Bank Charges Expense", type: AccountType.EXPENSE },
    { code: "5200", name: "Inventory Adjustment", type: AccountType.EXPENSE },
  ];

  for (const a of accounts) {
    await prisma.account.upsert({
      where: { code: a.code },
      update: {},
      create: a,
    });
  }

  // ---- Admin user ----
  const passwordHash = await bcrypt.hash("Admin@12345", 12);
  const admin = await prisma.user.upsert({
    where: { email: "admin@supplyweave.local" },
    update: {},
    create: {
      name: "System Administrator",
      email: "admin@supplyweave.local",
      passwordHash,
      role: RoleName.ADMIN,
    },
  });

  // ---- Warehouse ----
  const wh = await prisma.warehouse.upsert({
    where: { code: "WH-MAIN" },
    update: {},
    create: { code: "WH-MAIN", name: "Main Warehouse", address: "Chattogram, BD" },
  });

  // ---- Demo supplier ----
  await prisma.supplier.upsert({
    where: { supplierCode: "SUP-0001" },
    update: {},
    create: {
      supplierCode: "SUP-0001",
      companyName: "Global Textile Traders Ltd.",
      contactPerson: "Rahim Uddin",
      email: "sales@globaltextile.example",
      country: "China",
      currency: "USD",
      paymentTerms: "Net 30",
      leadTimeDays: 21,
      rating: 4.2,
      defaultWarehouseId: wh.id,
    },
  });

  // ---- Demo customer ----
  await prisma.customer.upsert({
    where: { customerCode: "CUST-0001" },
    update: {},
    create: {
      customerCode: "CUST-0001",
      companyName: "Bay Retail Chain",
      contactPerson: "Nasrin Akter",
      email: "purchasing@bayretail.example",
      creditLimit: 50000,
      currency: "USD",
    },
  });

  // ---- Demo products ----
  const products = [
    { sku: "SKU-1001", name: "Cotton Fabric Roll (50m)", category: "Raw Material", costPrice: 120, sellingPrice: 165, reorderLevel: 20, reorderQty: 100 },
    { sku: "SKU-1002", name: "Polyester Thread Spool", category: "Raw Material", costPrice: 3.5, sellingPrice: 5.25, reorderLevel: 200, reorderQty: 500 },
    { sku: "SKU-1003", name: "Packing Carton (Large)", category: "Packaging", costPrice: 1.2, sellingPrice: 1.8, reorderLevel: 500, reorderQty: 1000 },
  ];

  for (const p of products) {
    const product = await prisma.product.upsert({
      where: { sku: p.sku },
      update: {},
      create: { ...p, unit: "pcs" },
    });
    await prisma.stockItem.upsert({
      where: { productId_warehouseId: { productId: product.id, warehouseId: wh.id } },
      update: {},
      create: { productId: product.id, warehouseId: wh.id, onHand: 0 },
    });
  }

  console.log("Seed complete.");
  console.log("Login with: admin@supplyweave.local / Admin@12345");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
