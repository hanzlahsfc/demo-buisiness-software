"use client";

import { useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { fmtDate, monthStart, rs, todayISO } from "@/lib/format";
import { Badge, Button, Card, CardHead, Empty, Icon, PageHead, SearchInput } from "@/components/ui";
import { ExpenseFormModal } from "@/components/forms";

export default function ExpensesPage() {
  const { db, actions } = useStore();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const today = todayISO();
  const start = monthStart(today);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...db.expenses]
      .sort((a, b) => (a.date === b.date ? b.createdAt.localeCompare(a.createdAt) : b.date.localeCompare(a.date)))
      .filter((e) => (q ? `${e.number} ${e.category} ${e.paidTo} ${e.note}`.toLowerCase().includes(q) : true));
  }, [db.expenses, query]);

  const stats = useMemo(() => {
    const month = db.expenses.filter((e) => e.date >= start && e.date <= today);
    const byCategory = new Map<string, number>();
    for (const e of month) byCategory.set(e.category, (byCategory.get(e.category) || 0) + e.amount);
    const cash = month.filter((e) => e.method === "cash").reduce((s, e) => s + e.amount, 0);
    const bank = month.filter((e) => e.method === "bank").reduce((s, e) => s + e.amount, 0);
    const sorted = [...byCategory.entries()].sort((a, b) => b[1] - a[1]);
    return {
      monthTotal: month.reduce((s, e) => s + e.amount, 0),
      allTotal: db.expenses.reduce((s, e) => s + e.amount, 0),
      cash,
      bank,
      byCategory: sorted,
      max: Math.max(1, ...sorted.map(([, v]) => v)),
    };
  }, [db.expenses, start]);

  return (
    <>
      <PageHead
        title="Expenses"
        subtitle="Rent, salaries, transport, bills. Every expense is posted to its category and reduces cash or bank."
        actions={<Button variant="primary" icon="plus" onClick={() => setOpen(true)}>Record expense</Button>}
      />

      <div className="grid three" style={{ marginBottom: 14 }}>
        <Card pad>
          <div className="kpi-label">Expenses this month</div>
          <div className="kpi-value" style={{ fontSize: 21 }}>{rs(stats.monthTotal)}</div>
          <div className="tiny muted" style={{ marginTop: 3 }}>All-time {rs(stats.allTotal)}</div>
        </Card>
        <Card pad>
          <div className="kpi-label">Paid from cash</div>
          <div className="kpi-value" style={{ fontSize: 21 }}>{rs(stats.cash)}</div>
          <div className="tiny muted" style={{ marginTop: 3 }}>This month</div>
        </Card>
        <Card pad>
          <div className="kpi-label">Paid from bank</div>
          <div className="kpi-value" style={{ fontSize: 21 }}>{rs(stats.bank)}</div>
          <div className="tiny muted" style={{ marginTop: 3 }}>This month</div>
        </Card>
      </div>

      <div className="grid main-side">
        <Card>
          <CardHead title="Expense register" sub={`${rows.length} entries`} actions={<SearchInput value={query} onChange={setQuery} placeholder="Search category or vendor" />} />
          {rows.length === 0 ? (
            <Empty icon="receipt" title="No expenses recorded" text="Record rent, salaries, transport and other running costs." action={<Button variant="primary" icon="plus" onClick={() => setOpen(true)}>Record expense</Button>} />
          ) : (
            <div className="table-wrap">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Number</th>
                    <th>Category</th>
                    <th className="hide-sm">Paid to</th>
                    <th className="hide-sm">Date</th>
                    <th className="hide-sm">Paid from</th>
                    <th className="right">Amount</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((e) => (
                    <tr key={e.id}>
                      <td className="strong">{e.number}</td>
                      <td>
                        <Badge tone="violet">{e.category}</Badge>
                      </td>
                      <td className="truncate hide-sm">{e.paidTo || "—"}</td>
                      <td className="nowrap muted hide-sm">{fmtDate(e.date)}</td>
                      <td className="nowrap hide-sm">{e.method === "bank" ? "Bank" : "Cash"}</td>
                      <td className="right num strong">{rs(e.amount)}</td>
                      <td className="right">
                        <button
                          type="button"
                          className="icon-btn"
                          aria-label="Delete expense"
                          onClick={() => {
                            if (window.confirm(`Delete ${e.number} (${rs(e.amount)})?`)) actions.removeExpense(e.id);
                          }}
                        >
                          <Icon name="trash" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card>
          <CardHead title="This month by category" sub="Where the money went" />
          <div className="card-body">
            {stats.byCategory.length === 0 ? (
              <p className="small muted">No expenses this month yet.</p>
            ) : (
              stats.byCategory.map(([category, value]) => (
                <div key={category} style={{ marginBottom: 12 }}>
                  <div className="row" style={{ justifyContent: "space-between", marginBottom: 4 }}>
                    <span className="small">{category}</span>
                    <strong className="small num">{rs(value)}</strong>
                  </div>
                  <div className="bar">
                    <span style={{ width: `${Math.max(4, (value / stats.max) * 100)}%` }} />
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>

      <ExpenseFormModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}
