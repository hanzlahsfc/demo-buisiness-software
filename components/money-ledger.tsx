"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { fmtDate, monthStart, rs, todayISO } from "@/lib/format";
import { Avatar, Badge, Button, Card, CardHead, Empty, Icon, PageHead, SearchInput } from "./ui";
import { PaymentFormModal } from "./forms";

export default function MoneyLedger({ direction }: { direction: "in" | "out" }) {
  const { db, derived, partyById, actions } = useStore();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const isIn = direction === "in";
  const source = isIn ? db.receipts : db.payments;

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...source]
      .sort((a, b) => (a.date === b.date ? b.createdAt.localeCompare(a.createdAt) : b.date.localeCompare(a.date)))
      .map((doc) => ({ doc, party: partyById(doc.partyId) }))
      .filter((row) => {
        if (!q) return true;
        return `${row.doc.number} ${row.party?.businessName ?? ""} ${row.party?.name ?? ""} ${row.doc.note}`.toLowerCase().includes(q);
      });
  }, [source, partyById, query]);

  const totals = useMemo(() => {
    const start = monthStart(todayISO());
    const today = todayISO();
    const month = source.filter((d) => d.date >= start && d.date <= today).reduce((s, d) => s + d.amount, 0);
    const all = source.reduce((s, d) => s + d.amount, 0);
    return { month, all };
  }, [source]);

  const outstanding = isIn ? derived.totals.receivable : derived.totals.payable;

  return (
    <>
      <PageHead
        title={isIn ? "Customer receipts" : "Supplier payments"}
        subtitle={
          isIn
            ? "Money received from customers. Each receipt reduces their receivable automatically."
            : "Money paid to suppliers. Each payment reduces your payable automatically."
        }
        actions={
          <Button variant="primary" icon="plus" onClick={() => setOpen(true)}>
            {isIn ? "Receive payment" : "Pay supplier"}
          </Button>
        }
      />

      <div className="grid three" style={{ marginBottom: 14 }}>
        <Card pad>
          <div className="kpi-label">{isIn ? "Received this month" : "Paid this month"}</div>
          <div className="kpi-value" style={{ fontSize: 21 }}>{rs(totals.month)}</div>
          <div className="tiny muted" style={{ marginTop: 3 }}>{db.receipts && isIn ? "Customer receipts" : "Supplier payments"} since month start</div>
        </Card>
        <Card pad>
          <div className="kpi-label">{isIn ? "Total outstanding receivable" : "Total outstanding payable"}</div>
          <div className="kpi-value" style={{ fontSize: 21 }}>{rs(outstanding)}</div>
          <div className="tiny muted" style={{ marginTop: 3 }}>Across all accounts</div>
        </Card>
        <Card pad>
          <div className="kpi-label">{isIn ? "Total received" : "Total paid"}</div>
          <div className="kpi-value" style={{ fontSize: 21 }}>{rs(totals.all)}</div>
          <div className="tiny muted" style={{ marginTop: 3 }}>{source.length} entries</div>
        </Card>
      </div>

      <Card>
        <CardHead
          title={isIn ? "Receipt book" : "Payment book"}
          sub={`${rows.length} entries`}
          actions={<SearchInput value={query} onChange={setQuery} placeholder={isIn ? "Search customer or receipt" : "Search supplier or payment"} />}
        />
        {rows.length === 0 ? (
          <Empty
            icon={isIn ? "wallet" : "bank"}
            title={isIn ? "No receipts yet" : "No payments yet"}
            text={isIn ? "Record money received from a customer." : "Record a payment made to a supplier."}
            action={<Button variant="primary" icon="plus" onClick={() => setOpen(true)}>{isIn ? "Receive payment" : "Pay supplier"}</Button>}
          />
        ) : (
          <div className="table-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>{isIn ? "Receipt" : "Payment"}</th>
                  <th>{isIn ? "Customer" : "Supplier"}</th>
                  <th className="hide-sm">Date</th>
                  <th className="hide-sm">Method</th>
                  <th className="hide-sm">Note</th>
                  <th className="right">Amount</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map(({ doc, party }) => (
                  <tr key={doc.id}>
                    <td className="strong nowrap">{doc.number}</td>
                    <td>
                      <Link href={`/${isIn ? "customers" : "suppliers"}/${doc.partyId}`} className="row" style={{ color: "inherit" }}>
                        <Avatar name={party?.businessName || party?.name || "?"} tone={isIn ? "" : "blue"} />
                        <div className="truncate">
                          <span className="strong">{party?.businessName || party?.name}</span>
                          <span className="cell-sub">{party?.city}</span>
                        </div>
                      </Link>
                    </td>
                    <td className="nowrap muted hide-sm">{fmtDate(doc.date)}</td>
                    <td className="hide-sm"><Badge tone={doc.method === "bank" ? "blue" : ""}>{doc.method === "bank" ? "Bank" : "Cash"}</Badge></td>
                    <td className="truncate muted hide-sm">{doc.note || "—"}</td>
                    <td className="right num strong">{rs(doc.amount)}</td>
                    <td className="right">
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label="Delete"
                        onClick={() => {
                          if (window.confirm(`Delete ${doc.number} of ${rs(doc.amount)}?`)) {
                            if (isIn) actions.removeReceipt(doc.id);
                            else actions.removePayment(doc.id);
                          }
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

      <PaymentFormModal open={open} onClose={() => setOpen(false)} direction={direction} />
    </>
  );
}
