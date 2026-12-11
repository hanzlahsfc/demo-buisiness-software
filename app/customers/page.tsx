"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { openDocuments } from "@/lib/accounting";
import { fmtDate, rs, todayISO } from "@/lib/format";
import { Avatar, Badge, Button, Card, CardHead, Empty, PageHead, SearchInput } from "@/components/ui";
import { PartyFormModal } from "@/components/forms";

export default function CustomersPage() {
  const { db, derived } = useStore();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [sort, setSort] = useState<"balance" | "name" | "recent">("balance");

  const today = todayISO();

  const rows = useMemo(() => {
    const docs = openDocuments(db, "receivable");
    const aging = new Map<string, { overdue: number; oldest: number }>();
    for (const doc of docs) {
      const row = aging.get(doc.partyId) || { overdue: 0, oldest: 0 };
      row.overdue += doc.amount;
      row.oldest = Math.max(row.oldest, doc.days);
      aging.set(doc.partyId, row);
    }

    const list = db.parties
      .filter((p) => p.kind !== "supplier")
      .map((party) => {
        const net = derived.balances.get(party.id);
        const receivable = net?.receivable ?? 0;
        const extra = aging.get(party.id);
        const lastSale = db.sales
          .filter((s) => s.partyId === party.id)
          .sort((a, b) => b.date.localeCompare(a.date))[0];
        return { party, receivable, overdue: extra?.overdue ?? 0, oldest: extra?.oldest ?? 0, hasOpen: Boolean(extra), lastSale };
      });

    const q = query.trim().toLowerCase();
    const filtered = q
      ? list.filter((r) =>
          `${r.party.businessName} ${r.party.name} ${r.party.phone} ${r.party.city}`.toLowerCase().includes(q),
        )
      : list;

    return filtered.sort((a, b) => {
      if (sort === "name") return (a.party.businessName || a.party.name).localeCompare(b.party.businessName || b.party.name);
      if (sort === "recent") return (b.lastSale?.date || "").localeCompare(a.lastSale?.date || "");
      return b.receivable - a.receivable;
    });
  }, [db, derived, query, sort]);

  const totals = useMemo(() => {
    const docs = openDocuments(db, "receivable");
    return {
      receivable: derived.totals.receivable,
      overdue: docs.filter((d) => d.days > 30).reduce((s, d) => s + d.amount, 0),
      count: db.parties.filter((p) => p.kind !== "supplier").length,
    };
  }, [db, derived.totals.receivable]);

  const active = rows.filter((r) => r.receivable > 0.5).length;

  return (
    <>
      <PageHead
        title="Customers"
        subtitle="Each customer has a running ledger, receivable balance and ageing, created automatically."
        actions={
          <>
            <Button icon="download" onClick={() => window.print()}>Print list</Button>
            <Button variant="primary" icon="plus" onClick={() => setOpen(true)}>New customer</Button>
          </>
        }
      />

      <div className="grid three" style={{ marginBottom: 14 }}>
        <Card pad>
          <div className="kpi-label">Total receivable</div>
          <div className="kpi-value" style={{ fontSize: 21 }}>{rs(totals.receivable)}</div>
          <div className="tiny muted" style={{ marginTop: 3 }}>Across {active} accounts with balance</div>
        </Card>
        <Card pad>
          <div className="kpi-label">Overdue invoices (30+ days)</div>
          <div className="kpi-value" style={{ fontSize: 21 }}>{rs(totals.overdue)}</div>
          <div className="tiny muted" style={{ marginTop: 3 }}>Follow up on these first</div>
        </Card>
        <Card pad>
          <div className="kpi-label">Customer accounts</div>
          <div className="kpi-value" style={{ fontSize: 21 }}>{totals.count}</div>
          <div className="tiny muted" style={{ marginTop: 3 }}>As of {fmtDate(today)}</div>
        </Card>
      </div>

      <Card>
        <CardHead
          title="Customer ledger summary"
          sub={`${rows.length} accounts`}
          actions={<SearchInput value={query} onChange={setQuery} placeholder="Search name, phone, area" />}
        />
        <div className="card-body" style={{ paddingTop: 10, paddingBottom: 10, borderBottom: "1px solid var(--line)" }}>
          <div className="pill-row">
            {([["balance", "Highest balance"], ["recent", "Recent activity"], ["name", "Name"]] as Array<[typeof sort, string]>).map(([id, label]) => (
              <button type="button" key={id} className={`chip ${sort === id ? "active" : ""}`} onClick={() => setSort(id)}>
                {label}
              </button>
            ))}
          </div>
        </div>

        {rows.length === 0 ? (
          <Empty icon="users" title="No customers yet" text="Add your first customer to start selling on credit." action={<Button variant="primary" icon="plus" onClick={() => setOpen(true)}>New customer</Button>} />
        ) : (
          <div className="table-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Customer</th>
                  <th className="hide-sm">Phone</th>
                  <th className="hide-sm">Credit</th>
                  <th className="hide-sm">Last sale</th>
                  <th className="right">Receivable</th>
                  <th>Ageing</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map(({ party, receivable, oldest, hasOpen }) => (
                  <tr key={party.id}>
                    <td>
                      <Link href={`/customers/${party.id}`} className="row" style={{ color: "inherit" }}>
                        <Avatar name={party.businessName || party.name} />
                        <div className="truncate">
                          <span className="strong">{party.businessName || party.name}</span>
                          <span className="cell-sub">{party.name} · {party.city}</span>
                        </div>
                      </Link>
                    </td>
                    <td className="nowrap muted hide-sm">{party.phone}</td>
                    <td className="nowrap hide-sm">{party.creditDays} days</td>
                    <td className="nowrap muted hide-sm">
                      {db.sales.filter((s) => s.partyId === party.id).sort((a, b) => b.date.localeCompare(a.date))[0]
                        ? fmtDate(db.sales.filter((s) => s.partyId === party.id).sort((a, b) => b.date.localeCompare(a.date))[0].date)
                        : "—"}
                    </td>
                    <td className="right num strong">{rs(receivable)}</td>
                    <td>
                      {receivable <= 0.5 ? (
                        <Badge tone="green">Clear</Badge>
                      ) : !hasOpen ? (
                        <Badge tone="amber">Opening</Badge>
                      ) : oldest > 30 ? (
                        <Badge tone="red">{oldest}d overdue</Badge>
                      ) : (
                        <Badge tone="amber">{oldest}d</Badge>
                      )}
                    </td>
                    <td className="right hide-sm">
                      <Link href={`/customers/${party.id}`} className="btn sm">Ledger</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <PartyFormModal open={open} onClose={() => setOpen(false)} kind="customer" />
    </>
  );
}
