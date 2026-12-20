"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type {
  Company,
  DB,
  Expense,
  Item,
  Party,
  Purchase,
  Receipt,
  Sale,
  SupplierPayment,
} from "./types";
import { createSeed } from "./seed";
import {
  accountBalances,
  buildPostings,
  itemStocks,
  partyBalances,
  round2,
  totals as computeTotals,
  type AccountBalance,
} from "./accounting";
import { todayISO } from "./format";

const STORAGE_KEY = "bgt-business-suite-v1";

const uid = (prefix: string) => {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
};

const nowStamp = () => new Date().toISOString();

const nextNumber = (prefix: string, numbers: string[]) => {
  let max = 0;
  for (const no of numbers) {
    const match = no.match(/(\d+)\s*$/);
    if (match) max = Math.max(max, Number(match[1]));
  }
  return `${prefix}-${String(max + 1).padStart(4, "0")}`;
};

export type SaleInput = Omit<Sale, "id" | "number" | "createdAt">;
export type PurchaseInput = Omit<Purchase, "id" | "number" | "createdAt">;
export type PartyInput = Omit<Party, "id" | "createdAt">;
export type ItemInput = Omit<Item, "id" | "createdAt">;
export type ReceiptInput = Omit<Receipt, "id" | "number" | "createdAt">;
export type PaymentInput = Omit<SupplierPayment, "id" | "number" | "createdAt">;
export type ExpenseInput = Omit<Expense, "id" | "number" | "createdAt">;

interface Derived {
  postings: ReturnType<typeof buildPostings>;
  stocks: ReturnType<typeof itemStocks>;
  accounts: AccountBalance[];
  balances: ReturnType<typeof partyBalances>;
  totals: ReturnType<typeof computeTotals>;
}

interface StoreValue {
  db: DB;
  ready: boolean;
  derived: Derived;
  partyById: (id: string) => Party | undefined;
  itemById: (id: string) => Item | undefined;
  actions: {
    updateCompany: (patch: Partial<Company>) => void;
    addParty: (input: PartyInput) => Party;
    updateParty: (id: string, patch: Partial<Party>) => void;
    removeParty: (id: string) => void;
    addItem: (input: ItemInput) => Item;
    updateItem: (id: string, patch: Partial<Item>) => void;
    removeItem: (id: string) => void;
    addSale: (input: SaleInput) => Sale;
    addPurchase: (input: PurchaseInput) => Purchase;
    addReceipt: (input: ReceiptInput) => Receipt;
    addPayment: (input: PaymentInput) => SupplierPayment;
    addExpense: (input: ExpenseInput) => Expense;
    removeSale: (id: string) => void;
    removePurchase: (id: string) => void;
    removeReceipt: (id: string) => void;
    removePayment: (id: string) => void;
    removeExpense: (id: string) => void;
    resetDemo: () => void;
    importDb: (raw: string) => { ok: boolean; error?: string };
    exportDb: () => string;
  };
}

const StoreContext = createContext<StoreValue | null>(null);

const emptyCompany: Company = {
  name: "My Business",
  tagline: "",
  address: "",
  city: "",
  phone: "",
  email: "",
  ntn: "",
  openingCash: 0,
  openingBank: 0,
};

const isObject = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

const normalizeDb = (parsed: unknown): DB | null => {
  if (!isObject(parsed) || !isObject(parsed.company)) return null;
  if (!Array.isArray(parsed.parties) || !Array.isArray(parsed.items)) return null;

  const isText = (value: unknown): value is string => typeof value === "string";
  const isNumber = (value: unknown) => Number.isFinite(Number(value));
  const partyOk = (row: unknown) =>
    isObject(row) && isText(row.id) && row.id.length > 0 && (isText(row.name) || isText(row.businessName));
  const itemOk = (row: unknown) =>
    isObject(row) && isText(row.id) && row.id.length > 0 && isText(row.name);
  const lineOk = (row: unknown) =>
    isObject(row) && isText(row.id) && isText(row.itemId) && isText(row.name) && isNumber(row.qty) && isNumber(row.rate);
  const docOk = (row: unknown) =>
    isObject(row) && isText(row.id) && isText(row.number) && isText(row.date) && isText(row.createdAt);
  const saleOk = (row: unknown) =>
    docOk(row) &&
    isText((row as Record<string, unknown>).partyId) &&
    Array.isArray((row as Record<string, unknown>).lines) &&
    ((row as Record<string, unknown>).lines as unknown[]).every(lineOk);
  const moneyDocOk = (row: unknown) =>
    docOk(row) && isText((row as Record<string, unknown>).partyId) && isNumber((row as Record<string, unknown>).amount);
  const expenseOk = (row: unknown) =>
    docOk(row) && isText((row as Record<string, unknown>).category) && isNumber((row as Record<string, unknown>).amount);

  if (!parsed.parties.every(partyOk) || !parsed.items.every(itemOk)) return null;
  if (!Array.isArray(parsed.sales) && parsed.sales !== undefined) return null;
  if (!Array.isArray(parsed.purchases) && parsed.purchases !== undefined) return null;
  if (!Array.isArray(parsed.receipts) && parsed.receipts !== undefined) return null;
  if (!Array.isArray(parsed.payments) && parsed.payments !== undefined) return null;
  if (!Array.isArray(parsed.expenses) && parsed.expenses !== undefined) return null;
  if (Array.isArray(parsed.sales) && !parsed.sales.every(saleOk)) return null;
  if (Array.isArray(parsed.purchases) && !parsed.purchases.every(saleOk)) return null;
  if (Array.isArray(parsed.receipts) && !parsed.receipts.every(moneyDocOk)) return null;
  if (Array.isArray(parsed.payments) && !parsed.payments.every(moneyDocOk)) return null;
  if (Array.isArray(parsed.expenses) && !parsed.expenses.every(expenseOk)) return null;

  const company = parsed.company as Partial<Company>;
  const num = (value: unknown) => (Number.isFinite(Number(value)) ? Number(value) : 0);

  return {
    version: 1,
    company: {
      ...emptyCompany,
      ...company,
      name: String(company.name || emptyCompany.name),
      tagline: String(company.tagline ?? ""),
      address: String(company.address ?? ""),
      city: String(company.city ?? ""),
      phone: String(company.phone ?? ""),
      email: String(company.email ?? ""),
      ntn: String(company.ntn ?? ""),
      openingCash: num(company.openingCash),
      openingBank: num(company.openingBank),
    },
    parties: parsed.parties as Party[],
    items: parsed.items as Item[],
    sales: (parsed.sales as Sale[] | undefined) ?? [],
    purchases: (parsed.purchases as Purchase[] | undefined) ?? [],
    receipts: (parsed.receipts as Receipt[] | undefined) ?? [],
    payments: (parsed.payments as SupplierPayment[] | undefined) ?? [],
    expenses: (parsed.expenses as Expense[] | undefined) ?? [],
  };
};

const loadInitial = (): DB => {
  if (typeof window === "undefined") return createSeed();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DB;
      if (parsed && parsed.version === 1) {
        const db = normalizeDb(parsed);
        if (db) {
          if (db.company.tagline === "Wholesale Grocery & General Store") {
            db.company.tagline = "Retail Grocery & General Store";
          }
          return db;
        }
      }
    }
  } catch {
    /* ignore corrupt storage */
  }
  return createSeed();
};

export function StoreProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<DB>(() => createSeed());
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setDb(loadInitial());
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch {
      /* storage full or unavailable */
    }
  }, [db, ready]);

  const derived = useMemo<Derived>(() => {
    const postings = buildPostings(db);
    return {
      postings,
      stocks: itemStocks(db),
      accounts: accountBalances(postings),
      balances: partyBalances(postings),
      totals: computeTotals(db, postings),
    };
  }, [db]);

  const partyById = useCallback((id: string) => db.parties.find((p) => p.id === id), [db.parties]);
  const itemById = useCallback((id: string) => db.items.find((i) => i.id === id), [db.items]);

  const actions = useMemo<StoreValue["actions"]>(() => {
    const updateCompany = (patch: Partial<Company>) =>
      setDb((prev) => ({ ...prev, company: { ...prev.company, ...patch } }));

    const addParty = (input: PartyInput): Party => {
      const party: Party = { ...input, id: uid("party"), createdAt: nowStamp() };
      setDb((prev) => ({ ...prev, parties: [...prev.parties, party] }));
      return party;
    };

    const updateParty = (id: string, patch: Partial<Party>) =>
      setDb((prev) => ({
        ...prev,
        parties: prev.parties.map((p) => (p.id === id ? { ...p, ...patch } : p)),
      }));

    const removeParty = (id: string) =>
      setDb((prev) => ({ ...prev, parties: prev.parties.filter((p) => p.id !== id) }));

    const addItem = (input: ItemInput): Item => {
      const item: Item = { ...input, id: uid("item"), createdAt: nowStamp() };
      setDb((prev) => ({ ...prev, items: [...prev.items, item] }));
      return item;
    };

    const updateItem = (id: string, patch: Partial<Item>) =>
      setDb((prev) => ({
        ...prev,
        items: prev.items.map((i) => (i.id === id ? { ...i, ...patch } : i)),
      }));

    const removeItem = (id: string) =>
      setDb((prev) => ({ ...prev, items: prev.items.filter((i) => i.id !== id) }));

    const addSale = (input: SaleInput): Sale => {
      const sale: Sale = {
        ...input,
        id: uid("sale"),
        number: nextNumber("INV", db.sales.map((s) => s.number)),
        createdAt: nowStamp(),
      };
      setDb((prev) => ({ ...prev, sales: [...prev.sales, sale] }));
      return sale;
    };

    const addPurchase = (input: PurchaseInput): Purchase => {
      const bill: Purchase = {
        ...input,
        id: uid("purchase"),
        number: nextNumber("PUR", db.purchases.map((p) => p.number)),
        createdAt: nowStamp(),
      };
      setDb((prev) => ({ ...prev, purchases: [...prev.purchases, bill] }));
      return bill;
    };

    const addReceipt = (input: ReceiptInput): Receipt => {
      const receipt: Receipt = {
        ...input,
        id: uid("receipt"),
        number: nextNumber("RCV", db.receipts.map((r) => r.number)),
        createdAt: nowStamp(),
      };
      setDb((prev) => ({ ...prev, receipts: [...prev.receipts, receipt] }));
      return receipt;
    };

    const addPayment = (input: PaymentInput): SupplierPayment => {
      const payment: SupplierPayment = {
        ...input,
        id: uid("payment"),
        number: nextNumber("PAY", db.payments.map((p) => p.number)),
        createdAt: nowStamp(),
      };
      setDb((prev) => ({ ...prev, payments: [...prev.payments, payment] }));
      return payment;
    };

    const addExpense = (input: ExpenseInput): Expense => {
      const expense: Expense = {
        ...input,
        id: uid("expense"),
        number: nextNumber("EXP", db.expenses.map((e) => e.number)),
        createdAt: nowStamp(),
      };
      setDb((prev) => ({ ...prev, expenses: [...prev.expenses, expense] }));
      return expense;
    };

    const removeSale = (id: string) =>
      setDb((prev) => ({ ...prev, sales: prev.sales.filter((s) => s.id !== id) }));
    const removePurchase = (id: string) =>
      setDb((prev) => ({ ...prev, purchases: prev.purchases.filter((p) => p.id !== id) }));
    const removeReceipt = (id: string) =>
      setDb((prev) => ({ ...prev, receipts: prev.receipts.filter((r) => r.id !== id) }));
    const removePayment = (id: string) =>
      setDb((prev) => ({ ...prev, payments: prev.payments.filter((p) => p.id !== id) }));
    const removeExpense = (id: string) =>
      setDb((prev) => ({ ...prev, expenses: prev.expenses.filter((e) => e.id !== id) }));

    const resetDemo = () => setDb(createSeed());

    const exportDb = () => JSON.stringify(db, null, 2);

    const importDb = (raw: string) => {
      try {
        const parsed: unknown = JSON.parse(raw);
        const next = normalizeDb(parsed);
        if (!next) {
          return { ok: false, error: "This file does not look like a backup of this software." };
        }
        setDb(next);
        return { ok: true };
      } catch {
        return { ok: false, error: "Could not read that file. Please choose a valid JSON backup." };
      }
    };

    return {
      updateCompany,
      addParty,
      updateParty,
      removeParty,
      addItem,
      updateItem,
      removeItem,
      addSale,
      addPurchase,
      addReceipt,
      addPayment,
      addExpense,
      removeSale,
      removePurchase,
      removeReceipt,
      removePayment,
      removeExpense,
      resetDemo,
      importDb,
      exportDb,
    };
  }, [db]);

  const value = useMemo<StoreValue>(
    () => ({ db, ready, derived, partyById, itemById, actions }),
    [db, ready, derived, partyById, itemById, actions],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}

export const expenseCategories = [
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

export const itemUnits = ["bag", "bori", "carton", "dozen", "kg", "pcs", "litre", "pack"];

export { round2, todayISO };
