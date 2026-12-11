"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useStore } from "@/lib/store";
import type { DocLine, Method } from "@/lib/types";
import { round2 } from "@/lib/accounting";
import { rs, todayISO } from "@/lib/format";
import { Button, Card, CardHead, Field, Icon, Notice, PageHead } from "./ui";
import { PartyFormModal, ItemFormModal } from "./forms";

const num = (v: string) => {
  const n = Number(v.replace(/,/g, ""));
  return v.trim() === "" || !Number.isFinite(n) ? 0 : n;
};

export default function DocEditor({ kind }: { kind: "sale" | "purchase" }) {
  const router = useRouter();
  const { db, derived, actions } = useStore();

  const isSale = kind === "sale";
  const parties = useMemo(
    () =>
      db.parties.filter((p) =>
        isSale ? p.kind !== "supplier" : p.kind !== "customer",
      ),
    [db.parties, isSale],
  );

  const firstItem = db.items[0];
  const [partyId, setPartyId] = useState<string>(parties[0]?.id ?? "");
  const [date, setDate] = useState(todayISO());
  const [lines, setLines] = useState<DocLine[]>(() =>
    firstItem
      ? [
          {
            id: "l1",
            itemId: firstItem.id,
            name: firstItem.name,
            qty: 1,
            rate: isSale ? firstItem.saleRate : firstItem.purchaseRate,
          },
        ]
      : [],
  );
  const [discount, setDiscount] = useState("0");
  const [charges, setCharges] = useState("0");
  const [paid, setPaid] = useState("0");
  const [method, setMethod] = useState<Method>("cash");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [partyModal, setPartyModal] = useState(false);
  const [itemModal, setItemModal] = useState(false);

  const party = parties.find((p) => p.id === partyId);
  const net = partyId ? derived.balances.get(partyId) : undefined;
  const outstanding = isSale ? net?.receivable ?? 0 : net?.payable ?? 0;

  const subtotal = round2(lines.reduce((s, l) => s + l.qty * l.rate, 0));
  const total = round2(subtotal - num(discount) + num(charges));
  const cost = round2(
    lines.reduce((s, l) => s + l.qty * (derived.stocks.get(l.itemId)?.avgCost ?? l.rate), 0),
  );

  const updateLine = (id: string, patch: Partial<DocLine>) =>
    setLines((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));

  const pickItem = (lineId: string, itemId: string) => {
    const item = db.items.find((i) => i.id === itemId);
    if (!item) return;
    updateLine(lineId, {
      itemId,
      name: item.name,
      rate: isSale ? item.saleRate : item.purchaseRate,
    });
  };

  const addLine = () => {
    const used = new Set(lines.map((l) => l.itemId));
    const item = db.items.find((i) => !used.has(i.id)) || db.items[0];
    if (!item) return;
    setLines((prev) => [
      ...prev,
      {
        id: `l${Date.now()}${prev.length}`,
        itemId: item.id,
        name: item.name,
        qty: 1,
        rate: isSale ? item.saleRate : item.purchaseRate,
      },
    ]);
  };

  const removeLine = (id: string) =>
    setLines((prev) => (prev.length === 1 ? prev : prev.filter((l) => l.id !== id)));

  const save = () => {
    const fail = (message: string) => {
      setError(message);
      window.scrollTo({ top: 0, behavior: "smooth" });
    };
    if (!partyId) {
      fail("Choose a party for this document.");
      return;
    }
    if (!lines.length) {
      fail("Add at least one item.");
      return;
    }
    if (lines.some((l) => l.qty <= 0)) {
      fail("Every line needs a quantity greater than zero.");
      return;
    }
    if (lines.some((l) => l.rate < 0)) {
      fail("Rates cannot be negative.");
      return;
    }
    if (num(discount) < 0 || num(charges) < 0 || num(paid) < 0) {
      fail("Discount, freight and payment amounts cannot be negative.");
      return;
    }
    if (num(discount) > subtotal) {
      fail("Discount cannot be more than the subtotal.");
      return;
    }
    if (total <= 0) {
      fail("The document total must be greater than zero. Check the rates and discount.");
      return;
    }
    const payload = {
      date,
      partyId,
      lines: lines.map((l) => ({ ...l, qty: round2(l.qty), rate: round2(l.rate) })),
      discount: round2(num(discount)),
      charges: round2(num(charges)),
      paid: round2(num(paid)),
      method,
      note: note.trim(),
    };
    const created = isSale ? actions.addSale(payload) : actions.addPurchase(payload);
    router.push(`/${isSale ? "sales" : "purchases"}/${created.id}`);
  };

  const fullPaid = () => setPaid(String(Math.round(total)));
  const noPaid = () => setPaid("0");

  return (
    <>
      <PageHead
        title={isSale ? "New sale invoice" : "New purchase bill"}
        subtitle={
          isSale
            ? "Sell to a customer. Stock goes down and their ledger is updated automatically."
            : "Buy from a supplier. Stock goes up and their payable ledger is updated automatically."
        }
        actions={
          <>
            <Button onClick={() => router.back()}>Cancel</Button>
            <Button variant="primary" icon="check" onClick={save}>
              {isSale ? "Save invoice" : "Save bill"}
            </Button>
          </>
        }
      />

      {error ? (
        <div style={{ marginBottom: 14 }}>
          <Notice tone="warn">{error}</Notice>
        </div>
      ) : null}

      <div className="grid" style={{ gridTemplateColumns: "minmax(0,1fr)", gap: 14 }}>
        <Card>
          <div className="card-body">
            <div className="doc-head">
              <Field label={isSale ? "Customer" : "Supplier"}>
                <div className="row nowrap-row">
                  <select
                    className="select"
                    value={partyId}
                    onChange={(e) => setPartyId(e.target.value)}
                  >
                    {parties.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.businessName || p.name}
                      </option>
                    ))}
                  </select>
                  <Button icon="plus" onClick={() => setPartyModal(true)} className="nowrap">
                    New
                  </Button>
                </div>
              </Field>
              <Field label="Date">
                <input
                  className="input"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </Field>
              <Field label={isSale ? "Receivable now" : "Payable now"}>
                <div className="input" style={{ display: "flex", alignItems: "center", background: "var(--surface-3)" }}>
                  {rs(outstanding)}
                </div>
              </Field>
            </div>
            {party && !isSale ? (
              <p className="tiny muted" style={{ marginTop: 8 }}>
                {party.name} · {party.phone} · credit {party.creditDays} days
              </p>
            ) : null}
            {party && isSale ? (
              <p className="tiny muted" style={{ marginTop: 8 }}>
                {party.name} · {party.phone} · credit {party.creditDays} days
                {outstanding > 0 ? ` · already owes ${rs(outstanding)}` : ""}
              </p>
            ) : null}
          </div>
        </Card>

        <Card>
          <CardHead
            title={isSale ? "Items sold" : "Items purchased"}
            sub={`${lines.length} line${lines.length === 1 ? "" : "s"}`}
            actions={
              <>
                <Button size="sm" icon="box" onClick={() => setItemModal(true)}>New item</Button>
                <Button size="sm" icon="plus" onClick={addLine}>Add line</Button>
              </>
            }
          />
          <div className="card-body">
            <div className="doc-line doc-line-head">
              <span className="label">Item</span>
              <span className="label right">Qty</span>
              <span className="label right">Rate</span>
              <span className="label right">Amount</span>
              <span />
            </div>
            {lines.map((line) => {
              const item = db.items.find((i) => i.id === line.itemId);
              const stock = derived.stocks.get(line.itemId);
              return (
                <div className="doc-line" key={line.id}>
                  <select
                    className="select"
                    value={line.itemId}
                    onChange={(e) => pickItem(line.id, e.target.value)}
                  >
                    {db.items.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name} — {i.packNote || i.unit}
                      </option>
                    ))}
                  </select>
                  <label className="doc-cell">
                    <span className="doc-cell-label">Qty</span>
                    <input
                      className="input money-input"
                      type="number"
                      step="0.01"
                      min="0"
                      inputMode="decimal"
                      value={line.qty}
                      onChange={(e) => updateLine(line.id, { qty: num(e.target.value) })}
                    />
                  </label>
                  <label className="doc-cell">
                    <span className="doc-cell-label">Rate</span>
                    <input
                      className="input money-input"
                      type="number"
                      step="0.01"
                      min="0"
                      inputMode="decimal"
                      value={line.rate}
                      onChange={(e) => updateLine(line.id, { rate: num(e.target.value) })}
                    />
                  </label>
                  <div className="doc-cell">
                    <span className="doc-cell-label">Amount</span>
                    <span className="doc-amount money">{rs(line.qty * line.rate)}</span>
                  </div>
                  <button
                    type="button"
                    className="icon-btn doc-line-remove"
                    aria-label="Remove line"
                    onClick={() => removeLine(line.id)}
                    disabled={lines.length === 1}
                  >
                    <Icon name="x" />
                  </button>
                  <span className="doc-hint tiny muted">
                    {isSale
                      ? `Stock: ${stock?.qty ?? 0} ${item?.unit ?? ""} · cost ${rs(stock?.avgCost ?? 0)}`
                      : `In stock: ${stock?.qty ?? 0} ${item?.unit ?? ""}`}
                  </span>
                </div>
              );
            })}
          </div>
        </Card>

        <div className="grid two">
          <Card>
            <CardHead title="Payment" sub={isSale ? "How much is the customer paying now?" : "How much are you paying now?"} />
            <div className="card-body">
              <div className="field-row">
                <Field label="Amount paid (Rs)">
                  <input
                    className="input money-input"
                    type="number"
                    step="0.01"
                    min="0"
                    value={paid}
                    onChange={(e) => setPaid(e.target.value)}
                  />
                </Field>
                <Field label={isSale ? "Received in" : "Paid from"}>
                  <select
                    className="select"
                    value={method}
                    onChange={(e) => setMethod(e.target.value as Method)}
                  >
                    <option value="cash">Cash</option>
                    <option value="bank">Bank</option>
                  </select>
                </Field>
              </div>
              <div className="row" style={{ marginTop: 10 }}>
                <Button size="sm" onClick={fullPaid}>Full payment</Button>
                <Button size="sm" onClick={noPaid}>On credit</Button>
              </div>
              <div className="divider" />
              <div className="stat-line">
                <span>Balance on credit</span>
                <strong className={total - num(paid) > 0 ? "neg" : "pos"}>
                  {rs(Math.max(0, round2(total - num(paid))))}
                </strong>
              </div>
              <Field label="Note">
                <textarea
                  className="textarea"
                  style={{ marginTop: 10, minHeight: 54 }}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Optional note on this document"
                />
              </Field>
            </div>
          </Card>

          <Card>
            <CardHead title={isSale ? "Invoice total" : "Bill total"} />
            <div className="card-body">
              <div className="stat-line">
                <span>Subtotal</span>
                <strong>{rs(subtotal)}</strong>
              </div>
              <div className="field-row" style={{ marginTop: 8 }}>
                <Field label="Discount (Rs)">
                  <input
                    className="input money-input"
                    type="number"
                    step="0.01"
                    min="0"
                    value={discount}
                    onChange={(e) => setDiscount(e.target.value)}
                  />
                </Field>
                <Field label={isSale ? "Freight / other (Rs)" : "Freight / other (Rs)"}>
                  <input
                    className="input money-input"
                    type="number"
                    step="0.01"
                    min="0"
                    value={charges}
                    onChange={(e) => setCharges(e.target.value)}
                  />
                </Field>
              </div>
              <div className="stat-line big" style={{ marginTop: 6 }}>
                <span>Total</span>
                <strong>{rs(total)}</strong>
              </div>
              {isSale ? (
                <div className="stat-line">
                  <span>Estimated cost</span>
                  <strong>{rs(cost)}</strong>
                </div>
              ) : null}
              {isSale ? (
                <div className="stat-line">
                  <span>Gross margin</span>
                  <strong className={total - cost >= 0 ? "pos" : "neg"}>{rs(total - cost)}</strong>
                </div>
              ) : null}
            </div>
          </Card>
        </div>
      </div>

      <Card style={{ marginTop: 14 }}>
        <div className="card-body row wrap">
          <span className="small muted">
            {lines.length} line{lines.length === 1 ? "" : "s"} · Total {rs(total)}
          </span>
          <div style={{ flex: 1 }} />
          <Button onClick={() => router.back()}>Cancel</Button>
          <Button variant="primary" icon="check" onClick={save}>
            Save {isSale ? "invoice" : "bill"}
          </Button>
        </div>
      </Card>

      <PartyFormModal
        open={partyModal}
        onClose={() => setPartyModal(false)}
        kind={isSale ? "customer" : "supplier"}
        onSaved={(p) => setPartyId(p.id)}
      />

      <ItemFormModal
        open={itemModal}
        onClose={() => setItemModal(false)}
        onSaved={(item) =>
          setLines((prev) => [
            ...prev,
            {
              id: `l${Date.now()}${prev.length}`,
              itemId: item.id,
              name: item.name,
              qty: 1,
              rate: isSale ? item.saleRate : item.purchaseRate,
            },
          ])
        }
      />
    </>
  );
}
