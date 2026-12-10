"use client";

import { useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import {
  agingBuckets,
  docTotal,
  openDocuments,
  profitAndLoss,
  round2,
} from "@/lib/accounting";
import { addDays, fmtDate, pct, rs, todayISO } from "@/lib/format";
import { Badge, Button, Card, Field, PageHead, Tabs } from "@/components/ui";

type Tab = "receivable" | "payable" | "sales" | "purchases" | "items" | "stock" | "pnl" | "daybook";

export default function ReportsPage() {
  const { db, derived, partyById } = useStore();
  const today = todayISO();
  const [tab, setTab] = useState<Tab>("receivable");
  const [from, setFrom] = useState(addDays(today, -30));
  const [to, setTo] = useState(today);

  const recv = useMemo(() => openDocuments(db, "receivable"), [db]);
  const pay = useMemo(() => openDocuments(db, "payable"), [db]);
  const recvBuckets = agingBuckets(recv);
  const payBuckets = agingBuckets(pay);

  const salesInRange = useMemo(
    () => db.sales.filter((s) => s.date >= from && s.date <= to).sort((a, b) => a.date.localeCompare(b.date)),
    [db.sales, from, to],
  );
  const purchasesInRange = useMemo(
    () => db.purchases.filter((p) => p.date >= from && p.date <= to).sort((a, b) => a.date.localeCompare(b.date)),
    [db.purchases, from, to],
  );

  const pnl = useMemo(() => profitAndLoss(db, from, to), [db, from, to]);

  const itemReport = useMemo(() => {
    const map = new Map<string, { name: string; qty: number; revenue: number; cost: number }>();
    for (const sale of salesInRange) {
      for (const line of sale.lines) {
        const row = map.get(line.itemId) || { name: line.name, qty: 0, revenue: 0, cost: 0 };
        row.qty += line.qty;
        row.revenue += line.qty * line.rate;
        row.cost += line.qty * (derived.stocks.get(line.itemId)?.avgCost || line.rate);
        map.set(line.itemId, row);
      }
    }
    return [...map.entries()]
      .map(([id, row]) => ({ id, ...row, margin: row.revenue - row.cost }))
      .sort((a, b) => b.revenue - a.revenue);
  }, [salesInRange, derived.stocks]);

  const stockRows = useMemo(
    () =>
      db.items
        .map((item) => {
          const stock = derived.stocks.get(item.id);
          const qty = stock?.qty ?? 0;
          const cost = stock?.avgCost ?? item.purchaseRate;
          return { item, qty, cost, value: qty * cost, retail: qty * item.saleRate, low: qty <= item.reorderLevel };
        })
        .sort((a, b) => b.value - a.value),
    [db.items, derived.stocks],
  );

  const daybook = useMemo(() => {
    type Row = { date: string; type: string; ref: string; party: string; amount: number; direction: "in" | "out" | "none" };
    const rows: Row[] = [];
    for (const s of salesInRange) {
      const party = partyById(s.partyId);
      rows.push({ date: s.date, type: "Sale", ref: s.number, party: party?.businessName || "", amount: docTotal(s), direction: "in" });
    }
    for (const p of purchasesInRange) {
      const party = partyById(p.partyId);
      rows.push({ date: p.date, type: "Purchase", ref: p.number, party: party?.businessName || "", amount: docTotal(p), direction: "out" });
    }
    for (const r of db.receipts.filter((x) => x.date >= from && x.date <= to)) {
      const party = partyById(r.partyId);
      rows.push({ date: r.date, type: "Receipt", ref: r.number, party: party?.businessName || "", amount: r.amount, direction: "in" });
    }
    for (const p of db.payments.filter((x) => x.date >= from && x.date <= to)) {
      const party = partyById(p.partyId);
      rows.push({ date: p.date, type: "Payment", ref: p.number, party: party?.businessName || "", amount: p.amount, direction: "out" });
    }
    for (const e of db.expenses.filter((x) => x.date >= from && x.date <= to)) {
      rows.push({ date: e.date, type: "Expense", ref: e.number, party: e.category, amount: e.amount, direction: "out" });
    }
    return rows.sort((a, b) => b.date.localeCompare(a.date));
  }, [salesInRange, purchasesInRange, db.receipts, db.payments, db.expenses, partyById, from, to]);

  const recvByParty = useMemo(() => {
    const map = new Map<string, { name: string; current: number; d30: number; d60: number; d90: number; over: number; total: number }>();
    for (const doc of recv) {
      const row = map.get(doc.partyId) || { name: doc.partyName, current: 0, d30: 0, d60: 0, d90: 0, over: 0, total: 0 };
      if (doc.days <= 30) row.current += doc.amount;
      else if (doc.days <= 60) row.d30 += doc.amount;
      else if (doc.days <= 90) row.d60 += doc.amount;
      else if (doc.days <= 180) row.d90 += doc.amount;
      else row.over += doc.amount;
      row.total += doc.amount;
      map.set(doc.partyId, row);
    }
    return [...map.entries()].map(([id, row]) => ({ id, ...row })).sort((a, b) => b.total - a.total);
  }, [recv]);

  const payByParty = useMemo(() => {
    const map = new Map<string, { name: string; current: number; d30: number; d60: number; d90: number; over: number; total: number }>();
    for (const doc of pay) {
      const row = map.get(doc.partyId) || { name: doc.partyName, current: 0, d30: 0, d60: 0, d90: 0, over: 0, total: 0 };
      if (doc.days <= 30) row.current += doc.amount;
      else if (doc.days <= 60) row.d30 += doc.amount;
      else if (doc.days <= 90) row.d60 += doc.amount;
      else if (doc.days <= 180) row.d90 += doc.amount;
      else row.over += doc.amount;
      row.total += doc.amount;
      map.set(doc.partyId, row);
    }
    return [...map.entries()].map(([id, row]) => ({ id, ...row })).sort((a, b) => b.total - a.total);
  }, [pay]);

  const salesTotal = salesInRange.reduce((s, x) => s + docTotal(x), 0);
  const purchaseTotal = purchasesInRange.reduce((s, x) => s + docTotal(x), 0);

  return (
    <>
      <PageHead
        title="Reports"
        subtitle="Receivables, payables, registers, stock, profit and day book. All from your own entries."
        actions={<Button icon="print" onClick={() => window.print()}>Print report</Button>}
      />

      <Card>
        <Tabs<Tab>
          value={tab}
          onChange={setTab}
          tabs={[
            { id: "receivable", label: "Receivables" },
            { id: "payable", label: "Payables" },
            { id: "sales", label: "Sales register" },
            { id: "purchases", label: "Purchase register" },
            { id: "items", label: "Item profit" },
            { id: "stock", label: "Stock valuation" },
            { id: "pnl", label: "Profit & loss" },
            { id: "daybook", label: "Day book" },
          ]}
        />

        <div className="card-body" style={{ paddingBottom: 0 }}>
          <div className="field-row" style={{ maxWidth: 420 }}>
            <Field label="From">
              <input className="input" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
            </Field>
            <Field label="To">
              <input className="input" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
            </Field>
          </div>
        </div>

        {tab === "receivable" ? (
          <>
            <div className="bucket-row">
              <div><div className="kpi-label">Current</div><div className="strong num">{rs(recvBuckets.current)}</div></div>
              <div><div className="kpi-label">31-60 days</div><div className="strong num">{rs(recvBuckets.d30)}</div></div>
              <div><div className="kpi-label">61-90 days</div><div className="strong num">{rs(recvBuckets.d60)}</div></div>
              <div><div className="kpi-label">91-180 days</div><div className="strong num">{rs(recvBuckets.d90)}</div></div>
              <div><div className="kpi-label">Over 180 days</div><div className="strong num neg">{rs(recvBuckets.over)}</div></div>
            </div>
            <div className="table-wrap">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Customer</th>
                    <th className="right">Current</th>
                    <th className="right">31-60</th>
                    <th className="right">61-90</th>
                    <th className="right">91-180</th>
                    <th className="right">180+</th>
                    <th className="right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {recvByParty.map((row) => (
                    <tr key={row.id}>
                      <td className="strong">{row.name}</td>
                      <td className="right num">{rs(row.current)}</td>
                      <td className="right num">{rs(row.d30)}</td>
                      <td className="right num">{rs(row.d60)}</td>
                      <td className="right num">{rs(row.d90)}</td>
                      <td className="right num neg">{rs(row.over)}</td>
                      <td className="right num strong">{rs(row.total)}</td>
                    </tr>
                  ))}
                  <tr className="total">
                    <td>Total receivable</td>
                    <td className="right num">{rs(recvBuckets.current)}</td>
                    <td className="right num">{rs(recvBuckets.d30)}</td>
                    <td className="right num">{rs(recvBuckets.d60)}</td>
                    <td className="right num">{rs(recvBuckets.d90)}</td>
                    <td className="right num">{rs(recvBuckets.over)}</td>
                    <td className="right num">{rs(recvBuckets.total)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="tiny muted" style={{ padding: "0 16px 14px" }}>
              Ageing uses unpaid invoices only. Opening balances are included in the customer ledger, not here.
            </p>
          </>
        ) : null}

        {tab === "payable" ? (
          <>
            <div className="bucket-row">
              <div><div className="kpi-label">Current</div><div className="strong num">{rs(payBuckets.current)}</div></div>
              <div><div className="kpi-label">31-60 days</div><div className="strong num">{rs(payBuckets.d30)}</div></div>
              <div><div className="kpi-label">61-90 days</div><div className="strong num">{rs(payBuckets.d60)}</div></div>
              <div><div className="kpi-label">91-180 days</div><div className="strong num">{rs(payBuckets.d90)}</div></div>
              <div><div className="kpi-label">Over 180 days</div><div className="strong num neg">{rs(payBuckets.over)}</div></div>
            </div>
            <div className="table-wrap">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Supplier</th>
                    <th className="right">Current</th>
                    <th className="right">31-60</th>
                    <th className="right">61-90</th>
                    <th className="right">91-180</th>
                    <th className="right">180+</th>
                    <th className="right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {payByParty.map((row) => (
                    <tr key={row.id}>
                      <td className="strong">{row.name}</td>
                      <td className="right num">{rs(row.current)}</td>
                      <td className="right num">{rs(row.d30)}</td>
                      <td className="right num">{rs(row.d60)}</td>
                      <td className="right num">{rs(row.d90)}</td>
                      <td className="right num neg">{rs(row.over)}</td>
                      <td className="right num strong">{rs(row.total)}</td>
                    </tr>
                  ))}
                  <tr className="total">
                    <td>Total payable</td>
                    <td className="right num">{rs(payBuckets.current)}</td>
                    <td className="right num">{rs(payBuckets.d30)}</td>
                    <td className="right num">{rs(payBuckets.d60)}</td>
                    <td className="right num">{rs(payBuckets.d90)}</td>
                    <td className="right num">{rs(payBuckets.over)}</td>
                    <td className="right num">{rs(payBuckets.total)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </>
        ) : null}

        {tab === "sales" ? (
          <div className="table-wrap">
            <table className="tbl compact">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Invoice</th>
                  <th>Customer</th>
                  <th className="right">Items</th>
                  <th className="right">Total</th>
                  <th className="right">Paid</th>
                  <th className="right">Balance</th>
                </tr>
              </thead>
              <tbody>
                {salesInRange.map((s) => {
                  const total = docTotal(s);
                  return (
                    <tr key={s.id}>
                      <td className="nowrap muted">{fmtDate(s.date)}</td>
                      <td className="strong">{s.number}</td>
                      <td className="truncate">{partyById(s.partyId)?.businessName}</td>
                      <td className="right num">{s.lines.length}</td>
                      <td className="right num">{rs(total)}</td>
                      <td className="right num">{rs(s.paid)}</td>
                      <td className="right num">{rs(Math.max(0, total - s.paid))}</td>
                    </tr>
                  );
                })}
                <tr className="total">
                  <td colSpan={4}>{salesInRange.length} invoices</td>
                  <td className="right num">{rs(salesTotal)}</td>
                  <td className="right num">{rs(salesInRange.reduce((s, x) => s + x.paid, 0))}</td>
                  <td className="right num">{rs(salesInRange.reduce((s, x) => s + Math.max(0, docTotal(x) - x.paid), 0))}</td>
                </tr>
              </tbody>
            </table>
          </div>
        ) : null}

        {tab === "purchases" ? (
          <div className="table-wrap">
            <table className="tbl compact">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Bill</th>
                  <th>Supplier</th>
                  <th className="right">Items</th>
                  <th className="right">Total</th>
                  <th className="right">Paid</th>
                  <th className="right">Balance</th>
                </tr>
              </thead>
              <tbody>
                {purchasesInRange.map((p) => {
                  const total = docTotal(p);
                  return (
                    <tr key={p.id}>
                      <td className="nowrap muted">{fmtDate(p.date)}</td>
                      <td className="strong">{p.number}</td>
                      <td className="truncate">{partyById(p.partyId)?.businessName}</td>
                      <td className="right num">{p.lines.length}</td>
                      <td className="right num">{rs(total)}</td>
                      <td className="right num">{rs(p.paid)}</td>
                      <td className="right num">{rs(Math.max(0, total - p.paid))}</td>
                    </tr>
                  );
                })}
                <tr className="total">
                  <td colSpan={4}>{purchasesInRange.length} bills</td>
                  <td className="right num">{rs(purchaseTotal)}</td>
                  <td className="right num">{rs(purchasesInRange.reduce((s, x) => s + x.paid, 0))}</td>
                  <td className="right num">{rs(purchasesInRange.reduce((s, x) => s + Math.max(0, docTotal(x) - x.paid), 0))}</td>
                </tr>
              </tbody>
            </table>
          </div>
        ) : null}

        {tab === "items" ? (
          <div className="table-wrap">
            <table className="tbl compact">
              <thead>
                <tr>
                  <th>Item</th>
                  <th className="right">Qty sold</th>
                  <th className="right">Sales value</th>
                  <th className="right">Cost</th>
                  <th className="right">Margin</th>
                  <th className="right">Margin %</th>
                </tr>
              </thead>
              <tbody>
                {itemReport.map((row) => (
                  <tr key={row.id}>
                    <td className="strong">{row.name}</td>
                    <td className="right num">{round2(row.qty)}</td>
                    <td className="right num">{rs(row.revenue)}</td>
                    <td className="right num">{rs(row.cost)}</td>
                    <td className={`right num ${row.margin >= 0 ? "pos" : "neg"}`}>{rs(row.margin)}</td>
                    <td className="right num">{row.revenue > 0 ? pct(row.margin / row.revenue) : "—"}</td>
                  </tr>
                ))}
                <tr className="total">
                  <td>Total</td>
                  <td className="right num">{round2(itemReport.reduce((s, r) => s + r.qty, 0))}</td>
                  <td className="right num">{rs(itemReport.reduce((s, r) => s + r.revenue, 0))}</td>
                  <td className="right num">{rs(itemReport.reduce((s, r) => s + r.cost, 0))}</td>
                  <td className="right num">{rs(itemReport.reduce((s, r) => s + r.margin, 0))}</td>
                  <td />
                </tr>
              </tbody>
            </table>
          </div>
        ) : null}

        {tab === "stock" ? (
          <div className="table-wrap">
            <table className="tbl compact">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Unit</th>
                  <th className="right">Qty</th>
                  <th className="right">Avg cost</th>
                  <th className="right">Value at cost</th>
                  <th className="right">Value at retail</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {stockRows.map(({ item, qty, cost, value, retail, low }) => (
                  <tr key={item.id}>
                    <td className="strong">{item.name}</td>
                    <td className="muted">{item.unit}</td>
                    <td className="right num">{qty}</td>
                    <td className="right num">{rs(cost)}</td>
                    <td className="right num">{rs(value)}</td>
                    <td className="right num">{rs(retail)}</td>
                    <td>{qty <= 0 ? <Badge tone="red">Out</Badge> : low ? <Badge tone="amber">Low</Badge> : <Badge tone="green">OK</Badge>}</td>
                  </tr>
                ))}
                <tr className="total">
                  <td colSpan={4}>Total stock value</td>
                  <td className="right num">{rs(stockRows.reduce((s, r) => s + r.value, 0))}</td>
                  <td className="right num">{rs(stockRows.reduce((s, r) => s + r.retail, 0))}</td>
                  <td />
                </tr>
              </tbody>
            </table>
          </div>
        ) : null}

        {tab === "pnl" ? (
          <div className="grid two" style={{ padding: 16 }}>
            <div>
              <div className="stat-line"><span>Sales</span><strong>{rs(pnl.sales)}</strong></div>
              <div className="stat-line"><span>Cost of goods sold</span><strong>-{rs(pnl.cogs)}</strong></div>
              <div className="stat-line big"><span>Gross profit</span><strong>{rs(pnl.grossProfit)}</strong></div>
              <div className="stat-line"><span>Operating expenses</span><strong>-{rs(pnl.expenses)}</strong></div>
              <div className="stat-line big">
                <span>Net profit</span>
                <strong className={pnl.netProfit >= 0 ? "pos" : "neg"}>{rs(pnl.netProfit)}</strong>
              </div>
              <div className="stat-line">
                <span>Gross margin</span>
                <strong>{pnl.sales > 0 ? pct(pnl.grossProfit / pnl.sales) : "—"}</strong>
              </div>
              <div className="stat-line">
                <span>Net margin</span>
                <strong>{pnl.sales > 0 ? pct(pnl.netProfit / pnl.sales) : "—"}</strong>
              </div>
            </div>
            <div>
              <div className="label" style={{ marginBottom: 8 }}>Expenses by category</div>
              {pnl.expensesByCategory.length === 0 ? (
                <p className="small muted">No expenses in this period.</p>
              ) : (
                pnl.expensesByCategory.map(([category, value]) => (
                  <div className="stat-line" key={category}>
                    <span>{category}</span>
                    <strong>{rs(value)}</strong>
                  </div>
                ))
              )}
            </div>
          </div>
        ) : null}

        {tab === "daybook" ? (
          <div className="table-wrap">
            <table className="tbl compact">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Type</th>
                  <th>Reference</th>
                  <th>Party / category</th>
                  <th className="right">In</th>
                  <th className="right">Out</th>
                </tr>
              </thead>
              <tbody>
                {daybook.map((row, index) => (
                  <tr key={`${row.ref}-${index}`}>
                    <td className="nowrap muted">{fmtDate(row.date)}</td>
                    <td><Badge tone={row.direction === "in" ? "green" : "red"}>{row.type}</Badge></td>
                    <td className="strong">{row.ref}</td>
                    <td className="truncate">{row.party}</td>
                    <td className="right num">{row.direction === "in" ? rs(row.amount) : "—"}</td>
                    <td className="right num">{row.direction === "out" ? rs(row.amount) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </Card>
    </>
  );
}
