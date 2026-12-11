"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import {
  agingBuckets,
  openDocuments,
  profitAndLoss,
  round2,
} from "@/lib/accounting";
import { addDays, compact, fmtDate, monthStart, rs, todayISO } from "@/lib/format";
import { Avatar, Badge, Card, CardHead, Icon, Notice, PageHead, Stat } from "@/components/ui";

export default function DashboardPage() {
  const { db, derived, partyById } = useStore();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const today = todayISO();
  const start = monthStart(today);

  const data = useMemo(() => {
    const t = derived.totals;
    const monthPnl = profitAndLoss(db, start, today);
    const salesToday = db.sales.filter((s) => s.date === today);
    const salesMonth = db.sales.filter((s) => s.date >= start && s.date <= today);
    const todayTotal = salesToday.reduce((sum, s) => sum + s.lines.reduce((a, l) => a + l.qty * l.rate, 0) - s.discount + s.charges, 0);

    const trend: Array<{ date: string; total: number }> = [];
    for (let i = 13; i >= 0; i--) {
      const day = addDays(today, -i);
      const total = db.sales
        .filter((s) => s.date === day)
        .reduce((sum, s) => sum + s.lines.reduce((a, l) => a + l.qty * l.rate, 0) - s.discount + s.charges, 0);
      trend.push({ date: day, total: round2(total) });
    }
    const trendMax = Math.max(1, ...trend.map((d) => d.total));

    const customerSales = new Map<string, number>();
    for (const s of salesMonth) {
      const total = s.lines.reduce((a, l) => a + l.qty * l.rate, 0) - s.discount + s.charges;
      customerSales.set(s.partyId, (customerSales.get(s.partyId) || 0) + total);
    }
    const topCustomers = [...customerSales.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([id, value]) => ({ party: partyById(id), value }));

    const lowStock = db.items
      .map((i) => ({ item: i, stock: derived.stocks.get(i.id) }))
      .filter((x) => x.stock && x.stock.qty <= x.item.reorderLevel)
      .sort((a, b) => (a.stock!.qty - a.item.reorderLevel) - (b.stock!.qty - b.item.reorderLevel))
      .slice(0, 5);

    const receivableDocs = openDocuments(db, "receivable");
    const buckets = agingBuckets(receivableDocs);
    const overdue = receivableDocs.filter((d) => d.days > 30).slice(0, 5);

    const recent = [...db.sales].sort((a, b) => b.date.localeCompare(a.date) || b.number.localeCompare(a.number)).slice(0, 6);

    return {
      t,
      monthPnl,
      todayTotal: round2(todayTotal),
      todayCount: salesToday.length,
      monthSalesTotal: round2(monthPnl.sales),
      trend,
      trendMax,
      topCustomers,
      lowStock,
      buckets,
      overdue,
      recent,
    };
  }, [db, derived, start, today, partyById]);

  return (
    <>
      <PageHead
        title="Dashboard"
        subtitle={
          mounted
            ? `${fmtDate(today, "long")} · ${db.company.name}, ${db.company.city}`
            : "Business at a glance"
        }
        actions={
          <>
            <Link href="/sales/new" className="btn primary">
              <Icon name="plus" />
              New sale
            </Link>
            <Link href="/purchases/new" className="btn">
              <Icon name="plus" />
              Purchase bill
            </Link>
            <Link href="/expenses" className="btn">
              <Icon name="receipt" />
              Add expense
            </Link>
          </>
        }
      />

      <div className="grid kpi">
        <Stat
          label="Receivable from customers"
          value={rs(data.t.receivable)}
          icon="arrowDownLeft"
          tone="red"
          foot={
            <>
              <span className="badge amber dot">{rs(data.buckets.d30 + data.buckets.d60 + data.buckets.d90 + data.buckets.over)} of invoices over 30 days</span>
            </>
          }
        />
        <Stat
          label="Payable to suppliers"
          value={rs(data.t.payable)}
          icon="arrowUpRight"
          tone="amber"
          foot={<span>{db.parties.filter((p) => (derived.balances.get(p.id)?.payable ?? 0) > 0).length} suppliers with balance</span>}
        />
        <Stat
          label="Cash + bank"
          value={rs(data.t.cash + data.t.bank)}
          icon="wallet"
          tone="blue"
          foot={
            <>
              <span>Cash {compact(data.t.cash)}</span>
              <span className="muted">·</span>
              <span>Bank {compact(data.t.bank)}</span>
            </>
          }
        />
        <Stat
          label="Stock value at cost"
          value={rs(data.t.inventory)}
          icon="box"
          tone="violet"
          foot={<span>{db.items.length} items · {data.lowStock.length} low stock</span>}
        />
      </div>

      <div className="grid kpi" style={{ marginTop: 14 }}>
        <Stat
          label="Sales today"
          value={rs(data.todayTotal)}
          icon="cart"
          foot={<span>{data.todayCount} invoice{data.todayCount === 1 ? "" : "s"} today</span>}
        />
        <Stat
          label="Sales this month"
          value={rs(data.monthSalesTotal)}
          icon="trendUp"
          foot={<span>Since {fmtDate(start)}</span>}
        />
        <Stat
          label="Gross profit this month"
          value={rs(data.monthPnl.grossProfit)}
          icon="chart"
          tone="violet"
          foot={<span className={data.monthPnl.grossProfit >= 0 ? "pos" : "neg"}>{data.monthPnl.sales > 0 ? `${Math.round((data.monthPnl.grossProfit / data.monthPnl.sales) * 100)}% margin` : "No sales yet"}</span>}
        />
        <Stat
          label="Expenses this month"
          value={rs(data.monthPnl.expenses)}
          icon="receipt"
          tone="red"
          foot={<span>Net profit {rs(data.monthPnl.netProfit)}</span>}
        />
      </div>

      <div className="grid main-side" style={{ marginTop: 14 }}>
        <Card>
          <CardHead
            title="Sales trend"
            sub="Last 14 days, including credit sales"
            actions={<Badge tone="teal">Daily</Badge>}
          />
          <div className="card-body">
            <div className="trend">
              {data.trend.map((day, index) => (
                <div className="tcol" key={day.date} title={`${fmtDate(day.date)} — ${rs(day.total)}`}>
                  <div
                    className={`tbar ${index === data.trend.length - 1 ? "hi" : ""}`}
                    style={{ height: `${Math.max(4, (day.total / data.trendMax) * 100)}%` }}
                  />
                  <span className="tlabel">{day.date.slice(8)}</span>
                </div>
              ))}
            </div>
          </div>

          <CardHead
            title="Recent invoices"
            sub="Latest sales activity"
            actions={<Link href="/sales" className="btn-link">View all</Link>}
          />
          <div className="table-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Invoice</th>
                  <th>Customer</th>
                  <th>Date</th>
                  <th className="right">Total</th>
                  <th className="right">Balance</th>
                </tr>
              </thead>
              <tbody>
                {data.recent.map((sale) => {
                  const total = sale.lines.reduce((a, l) => a + l.qty * l.rate, 0) - sale.discount + sale.charges;
                  const balance = Math.max(0, total - sale.paid);
                  const party = partyById(sale.partyId);
                  return (
                    <tr key={sale.id}>
                      <td>
                        <Link href={`/sales/${sale.id}`} className="link">
                          {sale.number}
                        </Link>
                      </td>
                      <td>
                        <div className="row">
                          <Avatar name={party?.businessName || party?.name || "?"} />
                          <span className="truncate">{party?.businessName || party?.name}</span>
                        </div>
                      </td>
                      <td className="nowrap muted">{fmtDate(sale.date)}</td>
                      <td className="right num strong">{rs(total)}</td>
                      <td className="right">
                        {balance > 0 ? <Badge tone="amber">{rs(balance)}</Badge> : <Badge tone="green">Paid</Badge>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>

        <div className="grid" style={{ gridTemplateColumns: "minmax(0,1fr)", gap: 14, alignContent: "start" }}>
          <Card>
            <CardHead title="Needs attention" sub="Overdue receivables" />
            <div className="card-body" style={{ paddingTop: 6, paddingBottom: 6 }}>
              {data.overdue.length === 0 ? (
                <Notice tone="good" icon="check">
                  No invoice is overdue by more than 30 days. Good recovery.
                </Notice>
              ) : (
                data.overdue.map((doc) => (
                  <div className="stat-line" key={`${doc.partyId}-${doc.refNo}`}>
                    <span className="truncate">
                      <Link href={`/customers/${doc.partyId}`} className="link">
                        {doc.partyName}
                      </Link>
                      <span className="tiny muted"> · {doc.refNo} · {doc.days}d</span>
                    </span>
                    <strong>{rs(doc.amount)}</strong>
                  </div>
                ))
              )}
            </div>
          </Card>

          <Card>
            <CardHead
              title="Low stock"
              sub="At or below reorder level"
              actions={<Link href="/items" className="btn-link">Manage</Link>}
            />
            <div className="card-body" style={{ paddingTop: 6, paddingBottom: 6 }}>
              {data.lowStock.length === 0 ? (
                <Notice tone="good" icon="check">Everything is above the reorder level.</Notice>
              ) : (
                data.lowStock.map(({ item, stock }) => (
                  <div className="stat-line" key={item.id}>
                    <span className="truncate">
                      {item.name}
                      <span className="tiny muted"> · {item.unit}</span>
                    </span>
                    <strong className={stock!.qty <= 0 ? "neg" : "warnc"}>
                      {stock!.qty} / {item.reorderLevel}
                    </strong>
                  </div>
                ))
              )}
            </div>
          </Card>

          <Card>
            <CardHead title="Top customers" sub="This month" />
            <div className="card-body" style={{ paddingTop: 8 }}>
              {data.topCustomers.map(({ party, value }) => (
                <div className="stat-line" key={party?.id}>
                  <span className="row truncate">
                    <Avatar name={party?.businessName || "?"} />
                    <span className="truncate">{party?.businessName || party?.name}</span>
                  </span>
                  <strong>{rs(value)}</strong>
                </div>
              ))}
              {data.topCustomers.length === 0 ? <p className="small muted">No sales this month yet.</p> : null}
            </div>
          </Card>

          <Card>
            <CardHead title="Quick entry" sub="Common daily work" />
            <div className="card-body">
              <div className="grid two" style={{ gap: 8 }}>
                <Link href="/receipts" className="btn"><Icon name="arrowDownLeft" />Receive</Link>
                <Link href="/payments" className="btn"><Icon name="arrowUpRight" />Pay</Link>
                <Link href="/purchases/new" className="btn"><Icon name="truck" />Purchase</Link>
                <Link href="/accounts" className="btn"><Icon name="book" />Ledgers</Link>
              </div>
            </div>
          </Card>
        </div>
      </div>

      <div className="notice" style={{ marginTop: 16 }}>
        <Icon name="check" />
        <div>
          <strong>Every entry creates its ledger by itself.</strong> Create a supplier, enter the bill with
          rates, and the payable account, stock and cash are updated without any extra posting.
        </div>
      </div>
    </>
  );
}
