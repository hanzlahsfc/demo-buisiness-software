export type ID = string;

export type PartyKind = "customer" | "supplier" | "both";
export type Method = "cash" | "bank";

export interface Company {
  name: string;
  tagline: string;
  address: string;
  city: string;
  phone: string;
  email: string;
  ntn: string;
  openingCash: number;
  openingBank: number;
}

export interface Party {
  id: ID;
  kind: PartyKind;
  name: string;
  businessName: string;
  phone: string;
  address: string;
  city: string;
  creditDays: number;
  openingReceivable: number;
  openingPayable: number;
  notes: string;
  createdAt: string;
}

export interface Item {
  id: ID;
  code: string;
  name: string;
  category: string;
  unit: string;
  packNote: string;
  purchaseRate: number;
  saleRate: number;
  openingQty: number;
  openingCost: number;
  reorderLevel: number;
  createdAt: string;
}

export interface DocLine {
  id: ID;
  itemId: ID;
  name: string;
  qty: number;
  rate: number;
}

export interface Sale {
  id: ID;
  number: string;
  date: string;
  partyId: ID;
  lines: DocLine[];
  discount: number;
  charges: number;
  paid: number;
  method: Method;
  note: string;
  createdAt: string;
}

export interface Purchase {
  id: ID;
  number: string;
  date: string;
  partyId: ID;
  lines: DocLine[];
  discount: number;
  charges: number;
  paid: number;
  method: Method;
  note: string;
  createdAt: string;
}

export interface Receipt {
  id: ID;
  number: string;
  date: string;
  partyId: ID;
  amount: number;
  method: Method;
  note: string;
  createdAt: string;
}

export interface SupplierPayment {
  id: ID;
  number: string;
  date: string;
  partyId: ID;
  amount: number;
  method: Method;
  note: string;
  createdAt: string;
}

export interface Expense {
  id: ID;
  number: string;
  date: string;
  category: string;
  paidTo: string;
  amount: number;
  method: Method;
  note: string;
  createdAt: string;
}

export interface DB {
  version: number;
  company: Company;
  parties: Party[];
  items: Item[];
  sales: Sale[];
  purchases: Purchase[];
  receipts: Receipt[];
  payments: SupplierPayment[];
  expenses: Expense[];
}

export type AccountCode =
  | "cash"
  | "bank"
  | "receivable"
  | "payable"
  | "inventory"
  | "sales"
  | "cogs"
  | "opening"
  | `expense:${string}`;

export interface Posting {
  id: string;
  date: string;
  account: AccountCode;
  partyId?: ID;
  debit: number;
  credit: number;
  description: string;
  refType: "sale" | "purchase" | "receipt" | "payment" | "expense" | "opening";
  refId: string;
  refNo: string;
}

export interface ItemStock {
  itemId: ID;
  openingQty: number;
  purchasedQty: number;
  soldQty: number;
  qty: number;
  avgCost: number;
  value: number;
}

export interface PartyBalance {
  receivable: number;
  payable: number;
}

export interface LedgerRow {
  date: string;
  refNo: string;
  description: string;
  debit: number;
  credit: number;
  balance: number;
}
