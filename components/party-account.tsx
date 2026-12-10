"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { docTotal, openDocuments, partyLedger } from "@/lib/accounting";
import { fmtDate, rs } from "@/lib/format";
import { Avatar, Badge, Button, Card, CardHead, Empty, Notice, PageHead } from "./ui";
import { PartyFormModal, PaymentFormModal } from "./forms";

export default function PartyAccount({ kind, id }: { kind: "customer" | "supplier"; id: string }) {
  const { db, derived, partyById, actions } = useStore();
  const [edit, setEdit] = useState(false);
  const [pay, setPay] = useState(false);

  const party = partyById(id);
  const isCustomer = kind === "customer";

  const ledger = useMemo(
    () => (party ? partyLedger(derived.postings, party.id) : []),
    [derived.postings, party],
  );

  const docs = useMemo(() => {
    if (!party) return [];
    const list = isCustomer
      ? db.sales.filter((s) => s.partyId === party.id).map((s) => ({ id: s.id, number: s.number, date: s.date, total: docTotal(s), paid: s.paid, href: `/sales/${s.id}` }))
      : db.purchases.filter((p) => p.partyId === party.id).map((p) => ({ id: p.id, number: p.number, date: p.date, total: docTotal(p), paid: p.paid, href: `/purchases/${p.id}` }));
    return list.sort((a, b) => b.date.localeCompare(a.date));
  }, [db, party, isCustomer]);

  const open = useMemo(() => {
    if (!party) return [];
    return openDocuments(db, isCustomer ? "receivable" : "payable").filter((d) => d.partyId === party.id);
  }, [db, party, isCustomer]);

  if (!party) {
    return (
      <Card>
        <Empty title="Account not found" text="It may have been removed from this device." action={<Link href={`/${isCustomer ? "customers" : "suppliers"}`} className="btn">Back to list</Link>} />
      </Card>
    );
  }

  const balance = ledger.length ? ledger[ledger.length - 1].balance : 0;
  const outstanding = isCustomer ? Math.max(0, balance) : Math.max(0, -balance);
  const totalBusiness = docs.reduce((s, d) => s + d.total, 0);
  const overdue = open.filter((d) => d.days > 30).reduce((s, d) => s + d.amount, 0);

  return (
    <>
      <PageHead
        title={party.businessName || party.name}
        subtitle={
          <>
            {party.name} · {party.city} · {party.phone}
          </>
        }
        actions={
          <>
            <Button icon="print" onClick={() => window.print()}>Print ledger</Button>
            <Button icon="edit" onClick={() => setEdit(true)}>Edit</Button>
            <Button
              variant="primary"
              icon={isCustomer ? "cart" : "truck"}
              onClick={() => {
                window.location.href = isCustomer ? `/sales/new` : `/purchases/new`;
              }}
            >
              {isCustomer ? "New invoice" : "New bill"}
            </Button>
            <Button icon={isCustomer ? "arrowDownLeft" : "arrowUpRight"} onClick={() => setPay(true)}>
              {isCustomer ? "Receive" : "Pay"}
            </Button>
          </>
        }
      />

      <div className="grid main-side">
        <div className="grid" style={{ gridTemplateColumns: "minmax(0,1fr)", gap: 14, alignContent: "start" }}>
          <div className="grid three">
            <Card pad>
              <div className="kpi-label">{isCustomer ? "Receivable" : "Payable"}</div>
              <div className="kpi-value" style={{ fontSize: 20 }}>{rs(outstanding)}</div>
              <div className="tiny muted" style={{ marginTop: 3 }}>
                {isCustomer ? "Customer owes you" : "You owe supplier"}
              </div>
            </Card>
            <Card pad>
              <div className="kpi-label">Overdue over 30 days</div>
              <div className="kpi-value" style={{ fontSize: 20 }}>{rs(overdue)}</div>
              <div className="tiny muted" style={{ marginTop: 3 }}>{open.length} open document{open.length === 1 ? "" : "s"}</div>
            </Card>
            <Card pad>
              <div className="kpi-label">{isCustomer ? "Lifetime sales" : "Lifetime purchases"}</div>
              <div className="kpi-value" style={{ fontSize: 20 }}>{rs(totalBusiness)}</div>
              <div className="tiny muted" style={{ marginTop: 3 }}>{docs.length} documents</div>
            </Card>
          </div>

          <Card>
            <CardHead
              title="Ledger statement"
              sub={`${ledger.length} entries · running balance`}
              actions={<Badge tone={outstanding > 0 ? "amber" : "green"}>{outstanding > 0 ? "Balance due" : "Settled"}</Badge>}
            />
            {ledger.length === 0 ? (
              <Empty icon="book" title="No ledger entries" text="This account has no opening balance or documents yet." />
            ) : (
              <div className="table-wrap">
                <table className="tbl compact">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Ref</th>
                      <th>Particulars</th>
                      <th className="right">Debit</th>
                      <th className="right">Credit</th>
                      <th className="right">Balance</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ledger.map((row, index) => {
                      const shown = isCustomer ? row.balance : -row.balance;
                      return (
                        <tr key={`${row.refNo}-${index}`}>
                          <td className="nowrap muted">{row.date === "2000-01-01" ? "Opening" : fmtDate(row.date)}</td>
                          <td className="strong nowrap">{row.refNo}</td>
                          <td className="truncate">{row.description}</td>
                          <td className="right num">{row.debit ? rs(row.debit) : "—"}</td>
                          <td className="right num">{row.credit ? rs(row.credit) : "—"}</td>
                          <td className="right num strong">{rs(shown)}</td>
                        </tr>
                      );
                    })}
                    <tr className="total">
                      <td colSpan={5}>Closing balance</td>
                      <td className="right num">{rs(isCustomer ? balance : -balance)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <Card>
            <CardHead title={isCustomer ? "Invoices" : "Purchase bills"} sub={`${docs.length} documents`} />
            {docs.length === 0 ? (
              <Empty icon={isCustomer ? "cart" : "truck"} title="No documents yet" text={isCustomer ? "Create the first invoice for this customer." : "Enter the first bill for this supplier."} />
            ) : (
              <div className="table-wrap">
                <table className="tbl compact">
                  <thead>
                    <tr>
                      <th>{isCustomer ? "Invoice" : "Bill"}</th>
                      <th>Date</th>
                      <th className="right">Total</th>
                      <th className="right">Paid</th>
                      <th className="right">Balance</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {docs.map((doc) => {
                      const bal = Math.max(0, doc.total - doc.paid);
                      return (
                        <tr key={doc.id}>
                          <td>
                            <Link href={doc.href} className="link strong">{doc.number}</Link>
                          </td>
                          <td className="nowrap muted">{fmtDate(doc.date)}</td>
                          <td className="right num">{rs(doc.total)}</td>
                          <td className="right num">{rs(doc.paid)}</td>
                          <td className="right num">{bal > 0 ? <span className="neg">{rs(bal)}</span> : "—"}</td>
                          <td>{bal > 0 ? <Badge tone="amber">Open</Badge> : <Badge tone="green">Paid</Badge>}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>

        <div className="grid" style={{ gridTemplateColumns: "minmax(0,1fr)", gap: 14, alignContent: "start" }}>
          <Card>
            <CardHead title="Account details" />
            <div className="card-body">
              <div className="row" style={{ marginBottom: 12 }}>
                <Avatar name={party.businessName || party.name} tone={isCustomer ? "" : "blue"} />
                <div>
                  <strong>{party.businessName || party.name}</strong>
                  <div className="tiny muted">{party.name}</div>
                </div>
              </div>
              <div className="stat-line"><span>Type</span><strong>{isCustomer ? "Customer" : "Supplier"}</strong></div>
              <div className="stat-line"><span>Phone</span><strong>{party.phone || "—"}</strong></div>
              <div className="stat-line"><span>Area</span><strong>{party.city || "—"}</strong></div>
              <div className="stat-line"><span>Credit days</span><strong>{party.creditDays}</strong></div>
              <div className="stat-line"><span>Opening {isCustomer ? "receivable" : "payable"}</span><strong>{rs(isCustomer ? party.openingReceivable : party.openingPayable)}</strong></div>
              {party.notes ? <p className="small muted" style={{ marginTop: 10 }}>{party.notes}</p> : null}

              <div className="divider" />
              <Button block icon={isCustomer ? "arrowDownLeft" : "arrowUpRight"} onClick={() => setPay(true)}>
                {isCustomer ? "Receive payment" : "Pay this supplier"}
              </Button>
              <Button
                block
                variant="danger"
                icon="trash"
                style={{ marginTop: 8 }}
                onClick={() => {
                  if (docs.length > 0 || ledger.length > 0) {
                    window.alert("This account has ledger entries. Remove its documents first.");
                    return;
                  }
                  actions.removeParty(party.id);
                  window.location.href = `/${isCustomer ? "customers" : "suppliers"}`;
                }}
              >
                Delete account
              </Button>
            </div>
          </Card>

          <Card>
            <CardHead title="Open items" sub="Oldest first" />
            <div className="card-body" style={{ paddingTop: 6 }}>
              {open.length === 0 ? (
                <Notice tone="good" icon="check">No open balance on this account.</Notice>
              ) : (
                open
                  .sort((a, b) => b.days - a.days)
                  .map((doc) => (
                    <div className="stat-line" key={doc.refNo}>
                      <span>
                        {doc.refNo}
                        <span className="tiny muted"> · {doc.days}d</span>
                      </span>
                      <strong>{rs(doc.amount)}</strong>
                    </div>
                  ))
              )}
            </div>
          </Card>
        </div>
      </div>

      <PartyFormModal open={edit} onClose={() => setEdit(false)} kind={isCustomer ? "customer" : "supplier"} party={party} />
      <PaymentFormModal open={pay} onClose={() => setPay(false)} direction={isCustomer ? "in" : "out"} presetPartyId={party.id} />
    </>
  );
}
