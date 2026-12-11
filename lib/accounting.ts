import type {
  AccountCode,
  DB,
  DocLine,
  ItemStock,
  LedgerRow,
  Party,
  PartyBalance,
  Posting,
  Purchase,
  Sale,
} from "./types";
import { daysBetween, todayISO } from "./format";

/* ------------------------------------------------------------------ */
/* money helpers                                                       */
/* ------------------------------------------------------------------ */

export const lineTotal = (l: DocLine) => round2(l.qty * l.rate);

export const round2 = (n: number) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

export const docSubtotal = (lines: DocLine[]) =>
  round2(lines.reduce((sum, l) => sum + lineTotal(l), 0));

export const docTotal = (doc: { lines: DocLine[]; discount: number; charges: number }) =>
  round2(docSubtotal(doc.lines) - (doc.discount || 0) + (doc.charges || 0));

export const accountLabel = (code: AccountCode): string => {
  if (code.startsWith("expense:")) return `Expense - ${code.slice(8)}`;
  switch (code) {
    case "cash": return "Cash in hand";
    case "bank": return "Bank account";
    case "receivable": return "Accounts receivable";
    case "payable": return "Accounts payable";
    case "inventory": return "Inventory";
    case "sales": return "Sales";
    case "cogs": return "Cost of goods sold";
    case "opening": return "Opening balances";
    default: return code;
  }
};

/* ------------------------------------------------------------------ */
/* stock                                                               */
/* ------------------------------------------------------------------ */

export function itemStocks(db: DB): Map<string, ItemStock> {
  const map = new Map<string, ItemStock>();
  for (const item of db.items) {
    map.set(item.id, {
      itemId: item.id,
      openingQty: item.openingQty,
      purchasedQty: 0,
      soldQty: 0,
      qty: item.openingQty,
      avgCost: item.openingCost,
      value: round2(item.openingQty * item.openingCost),
    });
  }

  const purchased = new Map<string, number>();
  const purchasedValue = new Map<string, number>();
  for (const bill of db.purchases) {
    const subtotal = round2(bill.lines.reduce((sum, line) => sum + line.qty * line.rate, 0));
    const netTotal = round2(subtotal - (bill.discount || 0) + (bill.charges || 0));
    const totalQty = bill.lines.reduce((sum, line) => sum + line.qty, 0);
    // Landed cost: spread the bill's discount and freight over its lines so the
    // stock value stays equal to the inventory account in the ledger.
    const factor = subtotal > 0 ? netTotal / subtotal : 0;
    for (const line of bill.lines) {
      purchased.set(line.itemId, (purchased.get(line.itemId) || 0) + line.qty);
      const lineValue =
        subtotal > 0
          ? line.qty * line.rate * factor
          : totalQty > 0
            ? (line.qty / totalQty) * netTotal
            : 0;
      purchasedValue.set(line.itemId, (purchasedValue.get(line.itemId) || 0) + lineValue);
    }
  }
  const sold = new Map<string, number>();
  for (const inv of db.sales) {
    for (const line of inv.lines) {
      sold.set(line.itemId, (sold.get(line.itemId) || 0) + line.qty);
    }
  }

  for (const item of db.items) {
    const st = map.get(item.id)!;
    const pq = purchased.get(item.id) || 0;
    const pv = purchasedValue.get(item.id) || 0;
    const sq = sold.get(item.id) || 0;
    const openingValue = item.openingQty * item.openingCost;
    const totalQty = item.openingQty + pq;
    const avg = totalQty > 0 ? (openingValue + pv) / totalQty : item.purchaseRate;
    st.purchasedQty = pq;
    st.soldQty = sq;
    st.qty = round2(item.openingQty + pq - sq);
    st.avgCost = avg;
    st.value = round2(st.qty * avg);
  }
  return map;
}

/* ------------------------------------------------------------------ */
/* postings (double entry, derived from documents)                     */
/* ------------------------------------------------------------------ */

let postingSeq = 0;
const push = (
  out: Posting[],
  base: Omit<Posting, "id"> & { id?: string },
) => {
  out.push({ ...base, id: base.id || `p${++postingSeq}` });
};

export function buildPostings(db: DB): Posting[] {
  postingSeq = 0;
  const out: Posting[] = [];
  const stocks = itemStocks(db);

  // opening balances
  if (db.company.openingCash) {
    push(out, { date: "2000-01-01", account: "cash", debit: db.company.openingCash, credit: 0, description: "Opening cash in hand", refType: "opening", refId: "opening", refNo: "OPEN" });
    push(out, { date: "2000-01-01", account: "opening", debit: 0, credit: db.company.openingCash, description: "Opening cash in hand", refType: "opening", refId: "opening", refNo: "OPEN" });
  }
  if (db.company.openingBank) {
    push(out, { date: "2000-01-01", account: "bank", debit: db.company.openingBank, credit: 0, description: "Opening bank balance", refType: "opening", refId: "opening", refNo: "OPEN" });
    push(out, { date: "2000-01-01", account: "opening", debit: 0, credit: db.company.openingBank, description: "Opening bank balance", refType: "opening", refId: "opening", refNo: "OPEN" });
  }

  for (const item of db.items) {
    const value = round2(item.openingQty * item.openingCost);
    if (value) {
      push(out, { date: "2000-01-01", account: "inventory", debit: value, credit: 0, description: `Opening stock - ${item.name}`, refType: "opening", refId: item.id, refNo: "OPEN" });
      push(out, { date: "2000-01-01", account: "opening", debit: 0, credit: value, description: `Opening stock - ${item.name}`, refType: "opening", refId: item.id, refNo: "OPEN" });
    }
  }

  for (const party of db.parties) {
    const receivable = party.openingReceivable || 0;
    const payable = party.openingPayable || 0;
    if (receivable) {
      push(out, { date: "2000-01-01", account: "receivable", partyId: party.id, debit: receivable, credit: 0, description: `Opening balance - ${party.name}`, refType: "opening", refId: party.id, refNo: "OPEN" });
      push(out, { date: "2000-01-01", account: "opening", debit: 0, credit: receivable, description: `Opening balance - ${party.name}`, refType: "opening", refId: party.id, refNo: "OPEN" });
    }
    if (payable) {
      push(out, { date: "2000-01-01", account: "payable", partyId: party.id, debit: 0, credit: payable, description: `Opening balance - ${party.name}`, refType: "opening", refId: party.id, refNo: "OPEN" });
      push(out, { date: "2000-01-01", account: "opening", debit: payable, credit: 0, description: `Opening balance - ${party.name}`, refType: "opening", refId: party.id, refNo: "OPEN" });
    }
  }

  // sales
  for (const sale of db.sales) {
    const total = docTotal(sale);
    const cost = round2(
      sale.lines.reduce((sum, l) => sum + l.qty * (stocks.get(l.itemId)?.avgCost ?? l.rate), 0),
    );
    const party = db.parties.find((p) => p.id === sale.partyId);
    const partyName = party?.name || "Walk-in customer";
    const desc = `Sale ${sale.number} - ${partyName}`;

    if (sale.paid > 0) {
      push(out, { date: sale.date, account: sale.method === "bank" ? "bank" : "cash", debit: sale.paid, credit: 0, description: desc, refType: "sale", refId: sale.id, refNo: sale.number });
    }
    const onCredit = round2(total - sale.paid);
    if (onCredit > 0) {
      push(out, { date: sale.date, account: "receivable", partyId: sale.partyId, debit: onCredit, credit: 0, description: desc, refType: "sale", refId: sale.id, refNo: sale.number });
    } else if (onCredit < 0) {
      push(out, { date: sale.date, account: "receivable", partyId: sale.partyId, debit: 0, credit: -onCredit, description: `${desc} (advance)`, refType: "sale", refId: sale.id, refNo: sale.number });
    }
    push(out, { date: sale.date, account: "sales", debit: 0, credit: total, description: desc, refType: "sale", refId: sale.id, refNo: sale.number });
    if (cost > 0) {
      push(out, { date: sale.date, account: "cogs", debit: cost, credit: 0, description: `Cost of ${sale.number}`, refType: "sale", refId: sale.id, refNo: sale.number });
      push(out, { date: sale.date, account: "inventory", debit: 0, credit: cost, description: `Cost of ${sale.number}`, refType: "sale", refId: sale.id, refNo: sale.number });
    }
  }

  // purchases
  for (const bill of db.purchases) {
    const total = docTotal(bill);
    const party = db.parties.find((p) => p.id === bill.partyId);
    const desc = `Purchase ${bill.number} - ${party?.name || "Supplier"}`;

    push(out, { date: bill.date, account: "inventory", debit: total, credit: 0, description: desc, refType: "purchase", refId: bill.id, refNo: bill.number });
    if (bill.paid > 0) {
      push(out, { date: bill.date, account: bill.method === "bank" ? "bank" : "cash", debit: 0, credit: bill.paid, description: desc, refType: "purchase", refId: bill.id, refNo: bill.number });
    }
    const onCredit = round2(total - bill.paid);
    if (onCredit > 0) {
      push(out, { date: bill.date, account: "payable", partyId: bill.partyId, debit: 0, credit: onCredit, description: desc, refType: "purchase", refId: bill.id, refNo: bill.number });
    } else if (onCredit < 0) {
      push(out, { date: bill.date, account: "payable", partyId: bill.partyId, debit: -onCredit, credit: 0, description: `${desc} (advance paid)`, refType: "purchase", refId: bill.id, refNo: bill.number });
    }
  }

  // receipts from customers
  for (const receipt of db.receipts) {
    const party = db.parties.find((p) => p.id === receipt.partyId);
    const desc = `Receipt ${receipt.number} - ${party?.name || ""}`;
    push(out, { date: receipt.date, account: receipt.method === "bank" ? "bank" : "cash", debit: receipt.amount, credit: 0, description: desc, refType: "receipt", refId: receipt.id, refNo: receipt.number });
    push(out, { date: receipt.date, account: "receivable", partyId: receipt.partyId, debit: 0, credit: receipt.amount, description: desc, refType: "receipt", refId: receipt.id, refNo: receipt.number });
  }

  // payments to suppliers
  for (const payment of db.payments) {
    const party = db.parties.find((p) => p.id === payment.partyId);
    const desc = `Payment ${payment.number} - ${party?.name || ""}`;
    push(out, { date: payment.date, account: "payable", partyId: payment.partyId, debit: payment.amount, credit: 0, description: desc, refType: "payment", refId: payment.id, refNo: payment.number });
    push(out, { date: payment.date, account: payment.method === "bank" ? "bank" : "cash", debit: 0, credit: payment.amount, description: desc, refType: "payment", refId: payment.id, refNo: payment.number });
  }

  // expenses
  for (const expense of db.expenses) {
    const desc = `${expense.category}${expense.paidTo ? ` - ${expense.paidTo}` : ""}`;
    push(out, { date: expense.date, account: `expense:${expense.category}`, debit: expense.amount, credit: 0, description: desc, refType: "expense", refId: expense.id, refNo: expense.number });
    push(out, { date: expense.date, account: expense.method === "bank" ? "bank" : "cash", debit: 0, credit: expense.amount, description: desc, refType: "expense", refId: expense.id, refNo: expense.number });
  }

  return out;
}

/* ------------------------------------------------------------------ */
/* balances                                                            */
/* ------------------------------------------------------------------ */

export interface AccountBalance {
  code: AccountCode;
  debit: number;
  credit: number;
  balance: number; // debit positive
}

export function accountBalances(postings: Posting[]): AccountBalance[] {
  const map = new Map<AccountCode, AccountBalance>();
  for (const p of postings) {
    let row = map.get(p.account);
    if (!row) {
      row = { code: p.account, debit: 0, credit: 0, balance: 0 };
      map.set(p.account, row);
    }
    row.debit += p.debit;
    row.credit += p.credit;
  }
  for (const row of map.values()) {
    row.debit = round2(row.debit);
    row.credit = round2(row.credit);
    row.balance = round2(row.debit - row.credit);
  }
  return [...map.values()].sort((a, b) => a.code.localeCompare(b.code));
}

export function balanceOf(postings: Posting[], code: AccountCode): number {
  return round2(
    postings.reduce((sum, p) => (p.account === code ? sum + p.debit - p.credit : sum), 0),
  );
}

export function partyNet(postings: Posting[], partyId: string): number {
  // positive: party owes us (receivable), negative: we owe party (payable)
  return round2(
    postings.reduce(
      (sum, p) => (p.partyId === partyId ? sum + p.debit - p.credit : sum),
      0,
    ),
  );
}

export function partyBalances(postings: Posting[]): Map<string, PartyBalance> {
  const map = new Map<string, PartyBalance>();
  for (const p of postings) {
    if (!p.partyId) continue;
    if (p.account !== "receivable" && p.account !== "payable") continue;
    const row = map.get(p.partyId) || { receivable: 0, payable: 0 };
    if (p.account === "receivable") row.receivable += p.debit - p.credit;
    else row.payable += p.debit - p.credit;
    map.set(p.partyId, row);
  }
  for (const [id, row] of map) {
    map.set(id, {
      receivable: round2(Math.max(0, row.receivable)),
      payable: round2(Math.max(0, -row.payable)),
    });
  }
  return map;
}

export function totals(db: DB, postings = buildPostings(db)) {
  const balances = new Map(accountBalances(postings).map((b) => [b.code, b.balance]));
  const partyRows = partyBalances(postings);
  let receivable = 0;
  let payable = 0;
  for (const p of db.parties) {
    const row = partyRows.get(p.id);
    if (!row) continue;
    receivable += row.receivable;
    payable += row.payable;
  }
  return {
    cash: balances.get("cash") || 0,
    bank: balances.get("bank") || 0,
    receivable: round2(receivable),
    payable: round2(payable),
    inventory: balances.get("inventory") || 0,
    sales: -(balances.get("sales") || 0),
    cogs: balances.get("cogs") || 0,
    expenses: [...balances.entries()]
      .filter(([code]) => code.startsWith("expense:"))
      .reduce((sum, [, v]) => sum + v, 0),
  };
}

/* ------------------------------------------------------------------ */
/* party ledger                                                        */
/* ------------------------------------------------------------------ */

export function partyLedger(postings: Posting[], partyId: string): LedgerRow[] {
  const rows = postings
    .filter((p) => p.partyId === partyId)
    .sort((a, b) => (a.date === b.date ? a.refNo.localeCompare(b.refNo) : a.date.localeCompare(b.date)));
  let balance = 0;
  return rows.map((p) => {
    balance += p.debit - p.credit;
    return {
      date: p.date,
      refNo: p.refNo,
      description: p.description,
      debit: p.debit,
      credit: p.credit,
      balance: round2(balance),
    };
  });
}

export function accountLedger(postings: Posting[], code: AccountCode, partyId?: string): LedgerRow[] {
  const rows = postings
    .filter((p) => p.account === code && (partyId ? p.partyId === partyId : true))
    .sort((a, b) => (a.date === b.date ? a.refNo.localeCompare(b.refNo) : a.date.localeCompare(b.date)));
  let balance = 0;
  return rows.map((p) => {
    balance += p.debit - p.credit;
    return {
      date: p.date,
      refNo: p.refNo,
      description: p.description,
      debit: p.debit,
      credit: p.credit,
      balance: round2(balance),
    };
  });
}

/* ------------------------------------------------------------------ */
/* aging                                                               */
/* ------------------------------------------------------------------ */

export interface OpenDoc {
  partyId: string;
  partyName: string;
  refNo: string;
  date: string;
  amount: number;
  days: number;
}

export function openDocuments(db: DB, kind: "receivable" | "payable"): OpenDoc[] {
  const today = todayISO();
  const result: OpenDoc[] = [];

  for (const party of db.parties) {
    type Ev = { date: string; type: "doc" | "settle"; amount: number; refNo: string; createdAt: string };
    const events: Ev[] = [];

    if (kind === "receivable") {
      for (const s of db.sales.filter((x) => x.partyId === party.id)) {
        events.push({ date: s.date, type: "doc", amount: round2(docTotal(s) - s.paid), refNo: s.number, createdAt: s.createdAt });
      }
      for (const r of db.receipts.filter((x) => x.partyId === party.id)) {
        events.push({ date: r.date, type: "settle", amount: r.amount, refNo: r.number, createdAt: r.createdAt });
      }
    } else {
      for (const p of db.purchases.filter((x) => x.partyId === party.id)) {
        events.push({ date: p.date, type: "doc", amount: round2(docTotal(p) - p.paid), refNo: p.number, createdAt: p.createdAt });
      }
      for (const p of db.payments.filter((x) => x.partyId === party.id)) {
        events.push({ date: p.date, type: "settle", amount: p.amount, refNo: p.number, createdAt: p.createdAt });
      }
    }

    events.sort((a, b) =>
      a.date === b.date ? a.createdAt.localeCompare(b.createdAt) : a.date.localeCompare(b.date),
    );

    const open: { date: string; refNo: string; amount: number }[] = [];
    for (const ev of events) {
      if (ev.type === "doc") {
        if (ev.amount > 0) open.push({ date: ev.date, refNo: ev.refNo, amount: ev.amount });
      } else {
        let left = ev.amount;
        for (const doc of open) {
          if (left <= 0) break;
          const applied = Math.min(doc.amount, left);
          doc.amount = round2(doc.amount - applied);
          left = round2(left - applied);
        }
      }
    }

    for (const doc of open) {
      if (doc.amount > 0.5) {
        result.push({
          partyId: party.id,
          partyName: party.name,
          refNo: doc.refNo,
          date: doc.date,
          amount: round2(doc.amount),
          days: Math.max(0, daysBetween(doc.date, today)),
        });
      }
    }
  }

  return result.sort((a, b) => b.days - a.days);
}

export function agingBuckets(docs: OpenDoc[]) {
  const buckets = { current: 0, d30: 0, d60: 0, d90: 0, over: 0, total: 0 };
  for (const doc of docs) {
    buckets.total += doc.amount;
    if (doc.days <= 30) buckets.current += doc.amount;
    else if (doc.days <= 60) buckets.d30 += doc.amount;
    else if (doc.days <= 90) buckets.d60 += doc.amount;
    else if (doc.days <= 180) buckets.d90 += doc.amount;
    else buckets.over += doc.amount;
  }
  buckets.total = round2(buckets.total);
  return buckets;
}

/* ------------------------------------------------------------------ */
/* profit & loss                                                       */
/* ------------------------------------------------------------------ */

export function profitAndLoss(db: DB, from: string, to: string) {
  const postings = buildPostings(db).filter((p) => p.date >= from && p.date <= to && p.refType !== "opening");
  const sales = round2(postings.filter((p) => p.account === "sales").reduce((s, p) => s + p.credit - p.debit, 0));
  const cogs = round2(postings.filter((p) => p.account === "cogs").reduce((s, p) => s + p.debit - p.credit, 0));
  const expenseMap = new Map<string, number>();
  for (const p of postings) {
    if (p.account.startsWith("expense:")) {
      const cat = p.account.slice(8);
      expenseMap.set(cat, round2((expenseMap.get(cat) || 0) + p.debit - p.credit));
    }
  }
  const expenses = round2([...expenseMap.values()].reduce((s, v) => s + v, 0));
  return {
    sales,
    cogs,
    grossProfit: round2(sales - cogs),
    expenses,
    expensesByCategory: [...expenseMap.entries()].sort((a, b) => b[1] - a[1]),
    netProfit: round2(sales - cogs - expenses),
  };
}

/* ------------------------------------------------------------------ */
/* document registers                                                  */
/* ------------------------------------------------------------------ */

export function saleRevenue(sale: Sale) {
  return docTotal(sale);
}

export function purchaseTotal(bill: Purchase) {
  return docTotal(bill);
}

export function docMargin(db: DB, sale: Sale) {
  const stocks = itemStocks(db);
  const revenue = docTotal(sale);
  const cost = round2(sale.lines.reduce((s, l) => s + l.qty * (stocks.get(l.itemId)?.avgCost ?? l.rate), 0));
  return { revenue, cost, margin: round2(revenue - cost) };
}

export function partyLabel(party: Party) {
  return party.businessName || party.name;
}

export function partyCanBuy(party: Party) {
  return party.kind === "customer" || party.kind === "both";
}

export function partyCanSupply(party: Party) {
  return party.kind === "supplier" || party.kind === "both";
}
