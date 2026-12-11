"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { docTotal } from "@/lib/accounting";
import { fmtDate, monthStart, rs, todayISO } from "@/lib/format";
import { Avatar, Badge, Card, CardHead, Empty, Icon, PageHead, SearchInput } from "@/components/ui";

type Filter = "all" | "credit" | "paid" | "overdue";

export default function SalesPage() {
  const { db, partyById } = useStore();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

  const today = todayISO();
  const start = monthStart(today);

  const rows = useMemo(() => {
    const list = [...db.sales]
      .sort((a, b) => b.date.localeCompare(a.date) || b.number.localeCompare(a.number))
      .map((sale) => {
        const party = partyById(sale.partyId);
        const total = docTotal(sale);
        const balance = Math.max(0, total - sale.paid);
        const due = party ? fmtDate(sale.date) : fmtDate(sale.date);
        return { sale, party, total, balance, due };
      });

    const q = query.trim().toLowerCase();
    return list.filter((row) => {
      if (q) {
        const hay = `${row.sale.number} ${row.party?.businessName ?? ""} ${row.party?.name ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (filter === "paid") return row.balance <= 0.5;
      if (filter === "credit") return row.balance > 0.5;
      if (filter === "overdue") return row.balance > 0.5 && row.sale.date < monthStart(today);
      return true;
    });
  }, [db.sales, partyById, query, filter, today]);

  const totals = useMemo(() => {
    const month = db.sales.filter((s) => s.date >= start && s.date <= today);
    const monthTotal = month.reduce((sum, s) => sum + docTotal(s), 0);
    const outstanding = db.sales.reduce((sum, s) => sum + Math.max(0, docTotal(s) - s.paid), 0);
    return { monthTotal, outstanding, count: month.length };
  }, [db.sales, start, today]);

  return (
    <>
      <PageHead
        title="Sales invoices"
        subtitle="Every invoice updates the customer ledger, stock and cash on its own."
        actions={
          <>
            <Link href="/receipts" className="btn">
              <Icon name="arrowDownLeft" />
              Receipts
            </Link>
            <Link href="/sales/new" className="btn primary">
              <Icon name="plus" />
              New invoice
            </Link>
          </>
        }
      />

      <div className="grid three" style={{ marginBottom: 14 }}>
        <Card pad>
          <div className="kpi-label">Sales this month</div>
          <div className="kpi-value" style={{ fontSize: 21 }}>{rs(totals.monthTotal)}</div>
          <div className="tiny muted" style={{ marginTop: 3 }}>{totals.count} invoices since {fmtDate(start)}</div>
        </Card>
        <Card pad>
          <div className="kpi-label">Unpaid invoice value</div>
          <div className="kpi-value" style={{ fontSize: 21 }}>{rs(totals.outstanding)}</div>
          <div className="tiny muted" style={{ marginTop: 3 }}>Unpaid at invoice level; receipts post to the ledger</div>
        </Card>
        <Card pad>
          <div className="kpi-label">Average invoice</div>
          <div className="kpi-value" style={{ fontSize: 21 }}>
            {rs(db.sales.length ? db.sales.reduce((s, x) => s + docTotal(x), 0) / db.sales.length : 0)}
          </div>
          <div className="tiny muted" style={{ marginTop: 3 }}>Across {db.sales.length} invoices</div>
        </Card>
      </div>

      <Card>
        <CardHead
          title="All invoices"
          sub={`${rows.length} shown`}
          actions={
            <>
              <SearchInput value={query} onChange={setQuery} placeholder="Search invoice or customer" />
            </>
          }
        />
        <div className="card-body" style={{ paddingTop: 10, paddingBottom: 10, borderBottom: "1px solid var(--line)" }}>
          <div className="pill-row">
            {([
              ["all", "All"],
              ["credit", "On credit"],
              ["paid", "Paid"],
              ["overdue", "Old credit"],
            ] as Array<[Filter, string]>).map(([id, label]) => (
              <button
                type="button"
                key={id}
                className={`chip ${filter === id ? "active" : ""}`}
                onClick={() => setFilter(id)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {rows.length === 0 ? (
          <Empty
            icon="cart"
            title="No invoices match"
            text="Try a different search, or create the first invoice."
            action={<Link href="/sales/new" className="btn primary">New invoice</Link>}
          />
        ) : (
          <div className="table-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Invoice</th>
                  <th>Customer</th>
                  <th>Date</th>
                  <th className="right hide-sm">Items</th>
                  <th className="right">Total</th>
                  <th className="right hide-sm">Paid</th>
                  <th className="right">Balance</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ sale, party, total, balance }) => (
                  <tr key={sale.id}>
                    <td>
                      <Link href={`/sales/${sale.id}`} className="link strong">
                        {sale.number}
                      </Link>
                    </td>
                    <td>
                      <div className="row">
                        <Avatar name={party?.businessName || party?.name || "?"} />
                        <div className="truncate">
                          <span className="strong">{party?.businessName || party?.name}</span>
                          <span className="cell-sub">{party?.city}</span>
                        </div>
                      </div>
                    </td>
                    <td className="nowrap muted">{fmtDate(sale.date)}</td>
                    <td className="right num hide-sm">{sale.lines.length}</td>
                    <td className="right num strong">{rs(total)}</td>
                    <td className="right num hide-sm">{rs(sale.paid)}</td>
                    <td className="right num">{balance > 0 ? <span className="neg">{rs(balance)}</span> : <span className="muted">0</span>}</td>
                    <td>{balance > 0 ? <Badge tone="amber">Credit</Badge> : <Badge tone="green">Paid</Badge>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
