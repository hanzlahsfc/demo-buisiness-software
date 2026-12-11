"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { docTotal } from "@/lib/accounting";
import { fmtDate, monthStart, rs, todayISO } from "@/lib/format";
import { Avatar, Badge, Card, CardHead, Empty, Icon, PageHead, SearchInput } from "@/components/ui";

type Filter = "all" | "credit" | "paid";

export default function PurchasesPage() {
  const { db, partyById } = useStore();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

  const today = todayISO();
  const start = monthStart(today);

  const rows = useMemo(() => {
    const list = [...db.purchases]
      .sort((a, b) => b.date.localeCompare(a.date) || b.number.localeCompare(a.number))
      .map((bill) => {
        const party = partyById(bill.partyId);
        const total = docTotal(bill);
        return { bill, party, total, balance: Math.max(0, total - bill.paid) };
      });
    const q = query.trim().toLowerCase();
    return list.filter((row) => {
      if (q && !`${row.bill.number} ${row.party?.businessName ?? ""} ${row.party?.name ?? ""}`.toLowerCase().includes(q)) return false;
      if (filter === "paid") return row.balance <= 0.5;
      if (filter === "credit") return row.balance > 0.5;
      return true;
    });
  }, [db.purchases, partyById, query, filter]);

  const totals = useMemo(() => {
    const month = db.purchases.filter((p) => p.date >= start && p.date <= today);
    return {
      monthTotal: month.reduce((s, p) => s + docTotal(p), 0),
      outstanding: db.purchases.reduce((s, p) => s + Math.max(0, docTotal(p) - p.paid), 0),
      count: month.length,
    };
  }, [db.purchases, start, today]);

  return (
    <>
      <PageHead
        title="Purchase bills"
        subtitle="Enter a bill with rates and the supplier ledger, stock and payable are updated automatically."
        actions={
          <>
            <Link href="/payments" className="btn">
              <Icon name="arrowUpRight" />
              Payments
            </Link>
            <Link href="/purchases/new" className="btn primary">
              <Icon name="plus" />
              New bill
            </Link>
          </>
        }
      />

      <div className="grid three" style={{ marginBottom: 14 }}>
        <Card pad>
          <div className="kpi-label">Purchases this month</div>
          <div className="kpi-value" style={{ fontSize: 21 }}>{rs(totals.monthTotal)}</div>
          <div className="tiny muted" style={{ marginTop: 3 }}>{totals.count} bills since {fmtDate(start)}</div>
        </Card>
        <Card pad>
          <div className="kpi-label">Unpaid to suppliers</div>
          <div className="kpi-value" style={{ fontSize: 21 }}>{rs(totals.outstanding)}</div>
          <div className="tiny muted" style={{ marginTop: 3 }}>Unpaid at bill level; payments post to the ledger</div>
        </Card>
        <Card pad>
          <div className="kpi-label">Suppliers</div>
          <div className="kpi-value" style={{ fontSize: 21 }}>{db.parties.filter((p) => p.kind !== "customer").length}</div>
          <div className="tiny muted" style={{ marginTop: 3 }}>Active supplier accounts</div>
        </Card>
      </div>

      <Card>
        <CardHead
          title="All bills"
          sub={`${rows.length} shown`}
          actions={<SearchInput value={query} onChange={setQuery} placeholder="Search bill or supplier" />}
        />
        <div className="card-body" style={{ paddingTop: 10, paddingBottom: 10, borderBottom: "1px solid var(--line)" }}>
          <div className="pill-row">
            {([["all", "All"], ["credit", "Unpaid"], ["paid", "Paid"]] as Array<[Filter, string]>).map(([id, label]) => (
              <button type="button" key={id} className={`chip ${filter === id ? "active" : ""}`} onClick={() => setFilter(id)}>
                {label}
              </button>
            ))}
          </div>
        </div>

        {rows.length === 0 ? (
          <Empty icon="truck" title="No bills match" text="Try a different search, or record your first purchase." action={<Link href="/purchases/new" className="btn primary">New bill</Link>} />
        ) : (
          <div className="table-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Bill</th>
                  <th>Supplier</th>
                  <th>Date</th>
                  <th className="right hide-sm">Items</th>
                  <th className="right">Total</th>
                  <th className="right hide-sm">Paid</th>
                  <th className="right">Balance</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ bill, party, total, balance }) => (
                  <tr key={bill.id}>
                    <td>
                      <Link href={`/purchases/${bill.id}`} className="link strong">{bill.number}</Link>
                    </td>
                    <td>
                      <div className="row">
                        <Avatar name={party?.businessName || party?.name || "?"} tone="blue" />
                        <div className="truncate">
                          <span className="strong">{party?.businessName || party?.name}</span>
                          <span className="cell-sub">{party?.city}</span>
                        </div>
                      </div>
                    </td>
                    <td className="nowrap muted">{fmtDate(bill.date)}</td>
                    <td className="right num hide-sm">{bill.lines.length}</td>
                    <td className="right num strong">{rs(total)}</td>
                    <td className="right num hide-sm">{rs(bill.paid)}</td>
                    <td className="right num">{balance > 0 ? <span className="neg">{rs(balance)}</span> : <span className="muted">0</span>}</td>
                    <td>{balance > 0 ? <Badge tone="red">Payable</Badge> : <Badge tone="green">Paid</Badge>}</td>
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
