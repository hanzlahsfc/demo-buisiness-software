import type { DB, DocLine, Expense, Item, Party, Purchase, Receipt, Sale, SupplierPayment } from "./types";
import { addDays, todayISO } from "./format";
import { round2 } from "./accounting";

const mulberry32 = (seed: number) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const ITEMS: Array<[string, string, string, string, string, number, number, number, number, number]> = [
  // code, name, category, unit, packNote, purchase, sale, openingQty, reorder, openingCost
  ["RICE-BAS5", "Basmati Rice 5kg", "Rice", "bag", "5 kg bag", 2380, 2650, 120, 40, 2320],
  ["SUGAR-50", "Sugar 50kg", "Grocery", "bori", "50 kg bori", 8250, 8900, 45, 15, 8100],
  ["OIL-DL5", "Dalda Cooking Oil 5L", "Cooking Oil", "carton", "4 x 5L", 9000, 9800, 30, 10, 8850],
  ["OIL-SUN1", "Sunflower Oil 1L", "Cooking Oil", "dozen", "12 x 1L", 4900, 5400, 60, 20, 4780],
  ["TEA-TPL1", "Tapal Danedar Tea 1kg", "Tea", "carton", "12 x 1kg", 19200, 21000, 18, 6, 18800],
  ["FLOUR-10", "Wheat Flour 10kg", "Flour", "bag", "10 kg bag", 1020, 1150, 160, 50, 995],
  ["GHEE-1", "Banaspati Ghee 1kg", "Cooking Oil", "carton", "12 x 1kg", 14200, 15600, 22, 8, 13900],
  ["SOAP-LND", "Lifebuoy Soap", "Soap", "carton", "24 pcs", 3150, 3600, 70, 20, 3050],
  ["DET-1", "Surf Excel 1kg", "Detergent", "carton", "12 x 1kg", 6500, 7200, 40, 12, 6350],
  ["MILK-1", "Milk Pack 1L", "Dairy", "carton", "12 x 1L", 3800, 4200, 85, 25, 3700],
  ["BISC-MIX", "Biscuit Assorted", "Snacks", "carton", "24 packs", 4700, 5400, 50, 15, 4600],
  ["DRINK-15", "Soft Drink 1.5L", "Beverages", "carton", "6 x 1.5L", 1550, 1800, 110, 30, 1500],
  ["SALT-800", "Salt 800g", "Grocery", "carton", "12 x 800g", 1180, 1400, 65, 20, 1140],
  ["CHILLI-100", "Red Chilli Powder 100g", "Spices", "dozen", "12 x 100g", 1620, 1900, 35, 12, 1580],
  ["HALDI-100", "Turmeric Powder 100g", "Spices", "dozen", "12 x 100g", 1480, 1750, 40, 12, 1440],
  ["DAL-TOOR5", "Toor Dal 5kg", "Pulses", "bag", "5 kg bag", 3700, 4100, 28, 10, 3600],
  ["PEPPER-100", "Black Pepper 100g", "Spices", "dozen", "12 x 100g", 2250, 2600, 15, 6, 2180],
  ["DATES-500", "Dates 500g", "Dry Fruit", "carton", "12 x 500g", 3350, 3900, 22, 8, 3280],
];

const CUSTOMERS: Array<[string, string, string, string, number, number]> = [
  // business, contact, area, phone, creditDays, openingReceivable
  ["Malik Kiryana Store", "Muhammad Asif", "Johar Town", "0300 4411223", 15, 42000],
  ["Al-Noor General Store", "Bilal Ahmed", "Model Town", "0321 7789001", 15, 18500],
  ["Chaudhry Mini Market", "Nadeem Chaudhry", "Gulberg III", "0301 2345567", 30, 76000],
  ["Haji Sons Traders", "Usman Haji", "Shahalam Market", "0333 4512390", 30, 128000],
  ["New Rehmat Store", "Rehmat Ali", "Ichhra", "0345 8890123", 7, 9500],
  ["Bismillah Mart", "Faisal Sheikh", "DHA Phase 4", "0300 9900112", 15, 0],
  ["Gulberg Grocers", "Adnan Butt", "Garden Town", "0322 5566778", 15, 31000],
  ["Shahbaz Cash & Carry", "Shahbaz Khan", "Faisal Town", "0300 1122334", 30, 215000],
  ["Al-Falah Store", "Imran Yousaf", "Township", "0334 7766554", 7, 14500],
  ["City Mart", "Kashif Mehmood", "Cantt Bazaar", "0311 4455667", 15, 26000],
];

const SUPPLIERS: Array<[string, string, string, string, number, number]> = [
  ["Punjab Rice Mills", "Haji Riaz", "Faisalabad", "041 2556677", 20, 185000],
  ["Al-Habib Sugar Mills", "Tariq Mehmood", "Sheikhupura", "056 3311220", 15, 96000],
  ["Dalda Distributor", "Naeem Butt", "Lahore", "042 35554433", 30, 142000],
  ["Tapal Tea Agency", "Sohail Anwar", "Lahore", "042 37788990", 15, 68000],
  ["Unilever Distributor", "Adeel Raza", "Lahore", "042 36677881", 30, 233000],
  ["Shezan Beverages", "Hamza Iqbal", "Lahore", "042 39911220", 15, 41000],
];

const EXPENSE_CATEGORIES = [
  "Rent",
  "Utilities",
  "Salaries",
  "Transport",
  "Packing material",
  "Tea & refreshment",
  "Mobile & internet",
  "Repairs",
  "Miscellaneous",
];

export function createSeed(): DB {
  const rnd = mulberry32(20260217);
  const ri = (min: number, max: number) => Math.floor(rnd() * (max - min + 1)) + min;
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rnd() * arr.length)];
  const chance = (p: number) => rnd() < p;
  const today = todayISO();

  const items: Item[] = ITEMS.map((row, index) => ({
    id: `it${index + 1}`,
    code: row[0],
    name: row[1],
    category: row[2],
    unit: row[3],
    packNote: row[4],
    purchaseRate: row[5],
    saleRate: row[6],
    openingQty: row[7],
    reorderLevel: row[8],
    openingCost: row[9],
    createdAt: addDays(today, -120),
  }));

  const customers: Party[] = CUSTOMERS.map((row, index) => ({
    id: `cu${index + 1}`,
    kind: "customer",
    businessName: row[0],
    name: row[1],
    city: row[2],
    address: `${row[2]}, Lahore`,
    phone: row[3],
    creditDays: row[4],
    openingReceivable: row[5],
    openingPayable: 0,
    notes: "",
    createdAt: addDays(today, -110 + index),
  }));

  const suppliers: Party[] = SUPPLIERS.map((row, index) => ({
    id: `sp${index + 1}`,
    kind: "supplier",
    businessName: row[0],
    name: row[1],
    city: row[2],
    address: `${row[2]}`,
    phone: row[3],
    creditDays: row[4],
    openingReceivable: 0,
    openingPayable: row[5],
    notes: "",
    createdAt: addDays(today, -115 + index),
  }));

  const parties = [...customers, ...suppliers];
  const stock = new Map<string, number>();
  items.forEach((i) => stock.set(i.id, i.openingQty));

  const unitPurchaseQty = (unit: string) => {
    if (unit === "bag" || unit === "bori") return ri(4, 14);
    if (unit === "carton") return ri(2, 8);
    if (unit === "dozen") return ri(4, 12);
    return ri(3, 10);
  };
  const unitSaleQty = (unit: string) => {
    if (unit === "bag" || unit === "bori") return ri(1, 5);
    if (unit === "carton") return ri(1, 4);
    if (unit === "dozen") return ri(1, 5);
    return ri(1, 6);
  };

  const purchases: Purchase[] = [];
  for (let n = 0; n < 30; n++) {
    const date = addDays(today, -ri(2, 88));
    const supplier = pick(suppliers);
    const lines: DocLine[] = [];
    const lineCount = ri(2, 5);
    const used = new Set<string>();
    for (let l = 0; l < lineCount; l++) {
      const item = pick(items);
      if (used.has(item.id)) continue;
      used.add(item.id);
      const qty = unitPurchaseQty(item.unit);
      const rate = round2(item.purchaseRate * (0.96 + rnd() * 0.08));
      lines.push({ id: `pl${n}-${l}`, itemId: item.id, name: item.name, qty, rate });
      stock.set(item.id, (stock.get(item.id) || 0) + qty);
    }
    if (!lines.length) continue;
    const gross = lines.reduce((s, l) => s + l.qty * l.rate, 0);
    const paid = chance(0.45) ? round2(gross * (0.7 + rnd() * 0.3)) : 0;
    purchases.push({
      id: `pu${purchases.length + 1}`,
      number: "",
      date,
      partyId: supplier.id,
      lines,
      discount: chance(0.25) ? Math.round(gross * 0.01) : 0,
      charges: chance(0.3) ? ri(500, 3500) : 0,
      paid,
      method: chance(0.5) ? "bank" : "cash",
      note: "",
      createdAt: `${date}T${String(9 + (n % 8)).padStart(2, "0")}:15:00.000Z`,
    });
  }

  const sales: Sale[] = [];
  for (let n = 0; n < 78; n++) {
    const date = addDays(today, -ri(0, 74));
    const customer = pick(customers);
    const lines: DocLine[] = [];
    const lineCount = ri(2, 5);
    const used = new Set<string>();
    for (let l = 0; l < lineCount; l++) {
      const candidates = items.filter((i) => !used.has(i.id) && (stock.get(i.id) || 0) > 1);
      if (!candidates.length) break;
      const item = pick(candidates);
      used.add(item.id);
      const available = Math.floor(stock.get(item.id) || 0);
      const qty = Math.max(1, Math.min(unitSaleQty(item.unit), available));
      if (qty < 1) continue;
      const rate = round2(item.saleRate * (0.98 + rnd() * 0.06));
      lines.push({ id: `sl${n}-${l}`, itemId: item.id, name: item.name, qty, rate });
      stock.set(item.id, (stock.get(item.id) || 0) - qty);
    }
    if (!lines.length) continue;
    const gross = lines.reduce((s, l) => s + l.qty * l.rate, 0);
    const roll = rnd();
    const paid = roll < 0.42 ? round2(gross) : roll < 0.72 ? round2(gross * (0.3 + rnd() * 0.5)) : 0;
    sales.push({
      id: `sa${sales.length + 1}`,
      number: "",
      date,
      partyId: customer.id,
      lines,
      discount: chance(0.2) ? Math.round(gross * 0.01) : 0,
      charges: chance(0.12) ? ri(200, 1200) : 0,
      paid,
      method: chance(0.55) ? "cash" : "bank",
      note: "",
      createdAt: `${date}T${String(10 + (n % 9)).padStart(2, "0")}:30:00.000Z`,
    });
  }

  const receipts: Receipt[] = [];
  for (let n = 0; n < 26; n++) {
    const date = addDays(today, -ri(0, 55));
    const customer = pick(customers);
    receipts.push({
      id: `rc${n + 1}`,
      number: "",
      date,
      partyId: customer.id,
      amount: round2(ri(5, 60) * 1000 + ri(0, 900)),
      method: chance(0.6) ? "cash" : "bank",
      note: "",
      createdAt: `${date}T13:${String(n % 60).padStart(2, "0")}:00.000Z`,
    });
  }

  const payments: SupplierPayment[] = [];
  for (let n = 0; n < 22; n++) {
    const date = addDays(today, -ri(1, 60));
    const supplier = pick(suppliers);
    payments.push({
      id: `pm${n + 1}`,
      number: "",
      date,
      partyId: supplier.id,
      amount: round2(ri(20, 120) * 1000),
      method: chance(0.65) ? "bank" : "cash",
      note: "",
      createdAt: `${date}T14:${String(n % 60).padStart(2, "0")}:00.000Z`,
    });
  }

  const expenses: Expense[] = [];
  for (let n = 0; n < 34; n++) {
    const date = addDays(today, -ri(0, 70));
    const category = pick(EXPENSE_CATEGORIES);
    let amount = ri(1500, 18000);
    if (category === "Salaries") amount = ri(35000, 62000);
    if (category === "Rent") amount = 85000;
    if (category === "Utilities") amount = ri(9000, 26000);
    expenses.push({
      id: `ex${n + 1}`,
      number: "",
      date,
      category,
      paidTo: category === "Salaries" ? "Staff salaries" : category === "Rent" ? "Shop owner" : "",
      amount,
      method: category === "Rent" || chance(0.4) ? "bank" : "cash",
      note: "",
      createdAt: `${date}T16:${String(n % 60).padStart(2, "0")}:00.000Z`,
    });
  }

  const sortByDate = <T extends { date: string; createdAt: string }>(a: T, b: T) =>
    a.date === b.date ? a.createdAt.localeCompare(b.createdAt) : a.date.localeCompare(b.date);

  sales.sort(sortByDate).forEach((s, i) => (s.number = `INV-${String(i + 1).padStart(4, "0")}`));
  purchases.sort(sortByDate).forEach((p, i) => (p.number = `PUR-${String(i + 1).padStart(4, "0")}`));
  receipts.sort(sortByDate).forEach((r, i) => (r.number = `RCV-${String(i + 1).padStart(4, "0")}`));
  payments.sort(sortByDate).forEach((p, i) => (p.number = `PAY-${String(i + 1).padStart(4, "0")}`));
  expenses.sort(sortByDate).forEach((e, i) => (e.number = `EXP-${String(i + 1).padStart(4, "0")}`));

  return {
    version: 1,
    company: {
      name: "Bismillah G. Traders",
      tagline: "Wholesale Grocery & General Store",
      address: "Shop 14, Sabzi Mandi Road",
      city: "Lahore",
      phone: "+92 300 1234567",
      email: "accounts@bismillahgtraders.pk",
      ntn: "1234567-8",
      openingCash: 350000,
      openingBank: 1850000,
    },
    parties,
    items,
    sales,
    purchases,
    receipts,
    payments,
    expenses,
  };
}
