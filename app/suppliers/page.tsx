"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { openDocuments } from "@/lib/accounting";
import { fmtDate, rs, todayISO } from "@/lib/format";
import { Avatar, Badge, Button, Card, CardHead, Empty, PageHead, SearchInput } from "@/components/ui";
import { PartyFormModal } from "@/components/forms";

export default function SuppliersPage() {
  const { db, derived } = useStore();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);

  const today = todayISO();

  const rows = useMemo(() => {
    const docs = openDocuments(db, "payable");
    const aging = new Map<string, { overdue: number; oldest: number }>();
    for (const doc of docs) {
      const row = aging.get(doc.partyId) || { overdue: 0, oldest: 0 };
      row.overdue += doc.amount;
      row.oldest = Math.max(row.oldest, doc.days);
      aging.set(doc.partyId, row);
    }

    const list = db.parties
      .filter((p) => p.kind !== "customer")
      .map((party) => {
        const net = derived.balances.get(party.id);
        const payable = net?.payable ?? 0;
        const extra = aging.get(party.id);
        return { party, payable, oldest: extra?.oldest ?? 0, hasOpen: Boolean(extra) };
      });

    const q = query.trim().toLowerCase();
    const filtered = q
      ? list.filter((r) => `${r.party.businessName} ${r.party.name} ${r.party.phone} ${r.party.city}`.toLowerCase().includes(q))
      : list;
    return filtered.sort((a, b) => b.payable - a.payable);
  }, [db, derived, query]);

  const totals = useMemo(() => {
    const docs = openDocuments(db, "payable");
    return {
      payable: derived.totals.payable,
      overdue: docs.filter((d) => d.days > 30).reduce((s, d) => s + d.amount, 0),
      count: db.parties.filter((p) => p.kind !== "customer").length,
    };
  }, [db, derived.totals.payable]);

  return (
    <>
      <PageHead
        title="Suppliers"
        subtitle="Enter a purchase bill and this ledger updates on its own. No separate payable entry needed."
        actions={<Button variant="primary" icon="plus" onClick={() => setOpen(true)}>New supplier</Button>}
      />

      <div className="grid three" style={{ marginBottom: 14 }}>
        <Card pad>
          <div className="kpi-label">Total payable</div>
          <div className="kpi-value" style={{ fontSize: 21 }}>{rs(totals.payable)}</div>
          <div className="tiny muted" style={{ marginTop: 3 }}>You owe this to suppliers</div>
        </Card>
        <Card pad>
          <div className="kpi-label">Overdue bills (30+ days)</div>
          <div className="kpi-value" style={{ fontSize: 21 }}>{rs(totals.overdue)}</div>
          <div className="tiny muted" style={{ marginTop: 3 }}>Older unpaid bills</div>
        </Card>
        <Card pad>
          <div className="kpi-label">Supplier accounts</div>
          <div className="kpi-value" style={{ fontSize: 21 }}>{totals.count}</div>
          <div className="tiny muted" style={{ marginTop: 3 }}>As of {fmtDate(today)}</div>
        </Card>
      </div>

      <Card>
        <CardHead
          title="Supplier ledger summary"
          sub={`${rows.length} accounts`}
          actions={<SearchInput value={query} onChange={setQuery} placeholder="Search supplier or city" />}
        />
        {rows.length === 0 ? (
          <Empty icon="bag" title="No suppliers yet" text="Add a supplier, then enter their bill with rates." action={<Button variant="primary" icon="plus" onClick={() => setOpen(true)}>New supplier</Button>} />
        ) : (
          <div className="table-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Supplier</th>
                  <th className="hide-sm">Phone</th>
                  <th className="hide-sm">Credit</th>
                  <th className="hide-sm">Last bill</th>
                  <th className="right">Payable</th>
                  <th>Ageing</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map(({ party, payable, oldest, hasOpen }) => {
                  const last = db.purchases.filter((p) => p.partyId === party.id).sort((a, b) => b.date.localeCompare(a.date))[0];
                  return (
                    <tr key={party.id}>
                      <td>
                        <Link href={`/suppliers/${party.id}`} className="row" style={{ color: "inherit" }}>
                          <Avatar name={party.businessName || party.name} tone="blue" />
                          <div className="truncate">
                            <span className="strong">{party.businessName || party.name}</span>
                            <span className="cell-sub">{party.name} · {party.city}</span>
                          </div>
                        </Link>
                      </td>
                      <td className="nowrap muted hide-sm">{party.phone}</td>
                      <td className="nowrap hide-sm">{party.creditDays} days</td>
                      <td className="nowrap muted hide-sm">{last ? fmtDate(last.date) : "—"}</td>
                      <td className="right num strong">{rs(payable)}</td>
                      <td>{payable <= 0.5 ? <Badge tone="green">Clear</Badge> : !hasOpen ? <Badge tone="amber">Opening</Badge> : oldest > 30 ? <Badge tone="red">{oldest}d</Badge> : <Badge tone="amber">{oldest}d</Badge>}</td>
                      <td className="right hide-sm">
                        <Link href={`/suppliers/${party.id}`} className="btn sm">Ledger</Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <PartyFormModal open={open} onClose={() => setOpen(false)} kind="supplier" />
    </>
  );
}
