"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useStore } from "@/lib/store";
import { docSubtotal, docTotal, round2 } from "@/lib/accounting";
import { addDays, fmtDate, rs, todayISO } from "@/lib/format";
import { Avatar, Badge, Button, Card, Confirm, Empty, Icon } from "./ui";
import { PaymentFormModal } from "./forms";

export default function DocView({ kind, id }: { kind: "sale" | "purchase"; id: string }) {
  const router = useRouter();
  const { db, derived, actions, partyById } = useStore();
  const [confirm, setConfirm] = useState(false);
  const [payOpen, setPayOpen] = useState(false);

  const doc = useMemo(() => {
    if (kind === "sale") return db.sales.find((s) => s.id === id);
    return db.purchases.find((p) => p.id === id);
  }, [db.sales, db.purchases, id, kind]);

  const docId = doc?.id;
  useEffect(() => {
    if (!docId || typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("print") !== "1") return;
    window.history.replaceState(null, "", window.location.pathname);
    const timer = window.setTimeout(() => window.print(), 450);
    return () => window.clearTimeout(timer);
  }, [docId]);

  if (!doc) {
    return (
      <Card>
        <Empty
          title="Document not found"
          text="It may have been deleted from this device."
          action={
            <Link href={kind === "sale" ? "/sales" : "/purchases"} className="btn">
              Back to list
            </Link>
          }
        />
      </Card>
    );
  }

  const party = partyById(doc.partyId);
  const total = docTotal(doc);
  const subtotal = docSubtotal(doc.lines);
  const balance = Math.max(0, total - doc.paid);
  const margin =
    kind === "sale"
      ? (() => {
          const cost = round2(
            doc.lines.reduce(
              (sum, line) => sum + line.qty * (derived.stocks.get(line.itemId)?.avgCost ?? line.rate),
              0,
            ),
          );
          return { cost, margin: round2(total - cost) };
        })()
      : null;
  const title = kind === "sale" ? "Sale invoice" : "Purchase bill";
  const dueDate = party ? addDays(doc.date, party.creditDays) : doc.date;
  const isOverdue = balance > 0 && dueDate < todayISO();

  const remove = () => {
    if (kind === "sale") actions.removeSale(doc.id);
    else actions.removePurchase(doc.id);
    router.push(kind === "sale" ? "/sales" : "/purchases");
  };

  return (
    <>
      <div className="page-head no-print">
        <div>
          <h2>{doc.number}</h2>
          <p>
            {title} · {fmtDate(doc.date, "long")}
          </p>
        </div>
        <div className="spacer" />
        <div className="row wrap">
          <Button icon="chevronLeft" onClick={() => router.push(kind === "sale" ? "/sales" : "/purchases")}>
            All {kind === "sale" ? "invoices" : "bills"}
          </Button>
          <Button icon="print" onClick={() => window.print()}>
            {kind === "sale" ? "Print receipt" : "Print bill"}
          </Button>
          {balance > 0 ? (
            <Button
              variant="primary"
              icon={kind === "sale" ? "arrowDownLeft" : "arrowUpRight"}
              onClick={() => setPayOpen(true)}
            >
              {kind === "sale" ? "Receive payment" : "Pay supplier"}
            </Button>
          ) : null}
          <Button variant="danger" icon="trash" onClick={() => setConfirm(true)}>
            Delete
          </Button>
        </div>
      </div>

      <style>{`@media print { @page { size: 80mm auto; margin: 0; } }`}</style>
      <div className="thermal-receipt-print" aria-hidden="true">
        <div className="tr-center tr-shop">
          <strong>{db.company.name}</strong>
          {db.company.tagline ? <div>{db.company.tagline}</div> : null}
          <div>{db.company.address}, {db.company.city}</div>
          <div>{db.company.phone}{db.company.ntn ? ` | NTN ${db.company.ntn}` : ""}</div>
        </div>
        <div className="tr-rule" />
        <div className="tr-row"><span>{title} {doc.number}</span><span>{fmtDate(doc.date)}</span></div>
        <div className="tr-row"><span>{kind === "sale" ? "Customer" : "Supplier"}: {party?.businessName || party?.name || "-"}</span></div>
        {party?.phone ? <div className="tr-row"><span>{party.phone}</span></div> : null}
        <div className="tr-rule tr-dashed" />
        {doc.lines.map((line) => (
          <div key={line.id} className="tr-item">
            <div className="tr-item-name">{line.name}</div>
            <div className="tr-row">
              <span>{line.qty} x {rs(line.rate)}</span>
              <span>{rs(line.qty * line.rate)}</span>
            </div>
          </div>
        ))}
        <div className="tr-rule tr-dashed" />
        <div className="tr-row"><span>Subtotal</span><span>{rs(subtotal)}</span></div>
        {doc.discount ? <div className="tr-row"><span>Discount</span><span>-{rs(doc.discount)}</span></div> : null}
        {doc.charges ? <div className="tr-row"><span>Freight / other</span><span>{rs(doc.charges)}</span></div> : null}
        <div className="tr-row tr-total"><span>TOTAL</span><span>{rs(total)}</span></div>
        <div className="tr-row"><span>{kind === "sale" ? "Received" : "Paid"}</span><span>{rs(doc.paid)}</span></div>
        {balance > 0 ? <div className="tr-row"><span>Balance</span><span>{rs(balance)}</span></div> : null}
        {doc.note ? <div className="tr-note">Note: {doc.note}</div> : null}
        <div className="tr-rule tr-dashed" />
        <div className="tr-center tr-thanks">Thank you!</div>
        <div className="tr-center tr-credit">Powered by Cemzlah</div>
      </div>
      <Card className="invoice invoice-receipt">
        <div className="invoice-top">
          <div>
            <div className="invoice-brand">
              <div>
                <strong>{db.company.name}</strong>
                <span>{db.company.tagline}</span>
              </div>
            </div>
            <p className="invoice-addr">
              {db.company.address}, {db.company.city}
              <br />
              {db.company.phone} {db.company.ntn ? `· NTN ${db.company.ntn}` : ""}
            </p>
          </div>
          <div className="invoice-title">
            <h3>{title}</h3>
            <div className="invoice-meta">
              <span>
                <em>Number</em> {doc.number}
              </span>
              <span>
                <em>Date</em> {fmtDate(doc.date)}
              </span>
              <span>
                <em>{balance > 0 ? "Due" : "Status"}</em>{" "}
                {balance > 0 ? fmtDate(dueDate) : "Paid"}
              </span>
            </div>
            {balance <= 0 ? <Badge tone="green">Paid</Badge> : isOverdue ? <Badge tone="red">Overdue</Badge> : <Badge tone="amber">On credit</Badge>}
          </div>
        </div>

        <div className="invoice-parties">
          <div>
            <span className="label">{kind === "sale" ? "Bill to" : "Supplier"}</span>
            <div className="row" style={{ marginTop: 6 }}>
              <Avatar name={party?.businessName || party?.name || "?"} />
              <div>
                <strong>{party?.businessName || party?.name || "Unknown"}</strong>
                <div className="tiny muted">
                  {party?.name}
                  {party?.phone ? ` · ${party.phone}` : ""}
                </div>
                {party?.address ? <div className="tiny muted">{party.address}</div> : null}
              </div>
            </div>
          </div>
          <div className="right">
            <span className="label">Account</span>
            <div className="tiny muted" style={{ marginTop: 6 }}>
              {party?.city} · {party?.creditDays ?? 0} days credit
            </div>
            <div className="tiny muted">
              {kind === "sale" ? "Receivable" : "Payable"} after this document:{" "}
              <strong>
                {rs(
                  kind === "sale"
                    ? (derived.balances.get(doc.partyId)?.receivable ?? 0) - (derived.balances.get(doc.partyId)?.payable ?? 0)
                    : (derived.balances.get(doc.partyId)?.payable ?? 0) - (derived.balances.get(doc.partyId)?.receivable ?? 0),
                )}
              </strong>
            </div>
          </div>
        </div>

        <div className="table-wrap">
          <table className="tbl invoice-table">
            <thead>
              <tr>
                <th style={{ width: 38 }}>#</th>
                <th>Item</th>
                <th className="right">Qty</th>
                <th className="right">Rate</th>
                <th className="right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {doc.lines.map((line, index) => (
                <tr key={line.id}>
                  <td className="muted">{index + 1}</td>
                  <td className="strong">{line.name}</td>
                  <td className="right num">{line.qty}</td>
                  <td className="right num">{rs(line.rate)}</td>
                  <td className="right num strong">{rs(line.qty * line.rate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="invoice-foot">
          <div className="invoice-note">
            {doc.note ? (
              <p>
                <em>Note</em> {doc.note}
              </p>
            ) : null}
            <p className="tiny muted">
              {kind === "sale"
                ? "Goods once sold are checked at the counter. Please confirm quantity and quality at delivery."
                : "Bill checked and received in good condition."}
            </p>
            {margin ? (
              <p className="tiny muted no-print">
                Cost {rs(margin.cost)} · margin {rs(margin.margin)}
              </p>
            ) : null}
            <div className="signature">
              <span />
              <em>Authorised signature</em>
            </div>
          </div>

          <div className="invoice-totals">
            <div className="stat-line">
              <span>Subtotal</span>
              <strong>{rs(subtotal)}</strong>
            </div>
            {doc.discount ? (
              <div className="stat-line">
                <span>Discount</span>
                <strong>-{rs(doc.discount)}</strong>
              </div>
            ) : null}
            {doc.charges ? (
              <div className="stat-line">
                <span>Freight / other</span>
                <strong>{rs(doc.charges)}</strong>
              </div>
            ) : null}
            <div className="stat-line big">
              <span>Total</span>
              <strong>{rs(total)}</strong>
            </div>
            <div className="stat-line">
              <span>{kind === "sale" ? "Received" : "Paid"}</span>
              <strong>{rs(doc.paid)}</strong>
            </div>
            <div className="stat-line">
              <span>Balance</span>
              <strong className={balance > 0 ? "neg" : "pos"}>{rs(balance)}</strong>
            </div>
          </div>
        </div>
      </Card>

      {kind === "sale" && party ? (
        <div className="no-print" style={{ marginTop: 14 }}>
          <Link href={`/customers/${party.id}`} className="btn sm">
            <Icon name="book" />
            Open customer ledger
          </Link>
          {party.phone ? (
            <a href={`tel:${party.phone.replace(/\s/g, "")}`} className="btn sm" style={{ marginLeft: 8 }}>
              <Icon name="phone" />
              Call {party.name}
            </a>
          ) : null}
        </div>
      ) : null}

      {kind === "purchase" && party ? (
        <div className="no-print" style={{ marginTop: 14 }}>
          <Link href={`/suppliers/${party.id}`} className="btn sm">
            <Icon name="book" />
            Open supplier ledger
          </Link>
        </div>
      ) : null}

      <Confirm
        open={confirm}
        onClose={() => setConfirm(false)}
        onConfirm={remove}
        title={`Delete ${doc.number}?`}
        message="This removes the document and reverses its effect on stock, ledgers and cash. It cannot be undone."
      />

      <PaymentFormModal
        open={payOpen}
        onClose={() => setPayOpen(false)}
        direction={kind === "sale" ? "in" : "out"}
        presetPartyId={doc.partyId}
      />
    </>
  );
}
