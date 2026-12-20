"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useStore } from "@/lib/store";
import type { DocLine, Item, Method } from "@/lib/types";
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

  const [partyId, setPartyId] = useState<string>(parties[0]?.id ?? "");
  const [date, setDate] = useState(todayISO());
  const [lines, setLines] = useState<DocLine[]>([]);
  const [discount, setDiscount] = useState("0");
  const [charges, setCharges] = useState("0");
  const [paid, setPaid] = useState("0");
  const [paidTouched, setPaidTouched] = useState(false);
  const [method, setMethod] = useState<Method>("cash");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [partyModal, setPartyModal] = useState(false);
  const [itemModal, setItemModal] = useState(false);
  const [productQuery, setProductQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [scanCode, setScanCode] = useState("");
  const [scanMsg, setScanMsg] = useState("");

  const party = parties.find((p) => p.id === partyId);
  const net = partyId ? derived.balances.get(partyId) : undefined;
  const outstanding = isSale ? net?.receivable ?? 0 : net?.payable ?? 0;

  const subtotal = round2(lines.reduce((s, l) => s + l.qty * l.rate, 0));
  const total = round2(subtotal - num(discount) + num(charges));
  const received = num(paid);
  const appliedPaid = isSale ? Math.min(received, total) : received;
  const change = isSale ? Math.max(0, round2(received - total)) : 0;

  useEffect(() => {
    if (!isSale || paidTouched) return;
    setPaid(String(round2(total)));
  }, [total, isSale, paidTouched]);

  const categories = useMemo(
    () => [...new Set(db.items.map((i) => i.category))].sort(),
    [db.items],
  );
  const productMatches = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    return db.items.filter((item) => {
      if (categoryFilter !== "all" && item.category !== categoryFilter) return false;
      if (!q) return true;
      return `${item.name} ${item.code} ${item.category} ${item.packNote}`.toLowerCase().includes(q);
    });
  }, [db.items, productQuery, categoryFilter]);

  const updateLine = (id: string, patch: Partial<DocLine>) =>
    setLines((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));

  const addItemObject = (item: Item) => {
    setLines((prev) => {
      const existing = prev.find((l) => l.itemId === item.id);
      if (existing) {
        return prev.map((l) => (l.id === existing.id ? { ...l, qty: round2(l.qty + 1) } : l));
      }
      return [
        ...prev,
        {
          id: `l${Date.now()}${prev.length}`,
          itemId: item.id,
          name: item.name,
          qty: 1,
          rate: isSale ? item.saleRate : item.purchaseRate,
        },
      ];
    });
    setError("");
  };

  const addItemToCart = (itemId: string) => {
    const item = db.items.find((i) => i.id === itemId);
    if (!item) return;
    addItemObject(item);
  };

  const scanAdd = () => {
    const code = scanCode.trim();
    if (!code) return;
    const needle = code.toLowerCase();
    const item =
      db.items.find((i) => i.code.toLowerCase() === needle || i.name.toLowerCase() === needle) ||
      db.items.find((i) => i.code.toLowerCase().includes(needle) || i.name.toLowerCase().includes(needle));
    if (!item) {
      setScanMsg(`No product found for "${code}"`);
      return;
    }
    addItemToCart(item.id);
    setScanCode("");
    setScanMsg("");
  };

  const removeLine = (id: string) =>
    setLines((prev) => prev.filter((l) => l.id !== id));

  const clearCart = () => {
    setLines([]);
    setPaidTouched(false);
    setError("");
  };

  const save = (printReceipt = false) => {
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
      paid: round2(appliedPaid),
      method,
      note: note.trim(),
    };
    const created = isSale ? actions.addSale(payload) : actions.addPurchase(payload);
    const target = `/${isSale ? "sales" : "purchases"}/${created.id}`;
    router.push(printReceipt ? `${target}?print=1` : target);
  };

  const fullPaid = () => {
    setPaidTouched(true);
    setPaid(String(round2(total)));
  };
  const noPaid = () => {
    setPaidTouched(true);
    setPaid("0");
  };
  const setPayment = (value: string) => {
    setPaidTouched(true);
    setPaid(value);
  };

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
            {isSale ? (
              <Button icon="print" onClick={() => save(true)}>
                Save &amp; print
              </Button>
            ) : null}
            <Button variant="primary" icon="check" onClick={() => save(false)}>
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
            title={isSale ? "Add products" : "Add items"}
            sub={`${productMatches.length} of ${db.items.length} products`}
            actions={
              <Button size="sm" icon="box" onClick={() => setItemModal(true)}>
                New item
              </Button>
            }
          />
          <div className="card-body">
            <div className="pos-toolbar">
              <div className="pos-search">
                <input
                  className="input"
                  value={productQuery}
                  onChange={(e) => setProductQuery(e.target.value)}
                  placeholder="Search product by name, code, category or pack size"
                  aria-label="Search product"
                />
              </div>
              <form
                className="pos-scan"
                onSubmit={(e) => {
                  e.preventDefault();
                  scanAdd();
                }}
              >
                <input
                  className="input"
                  value={scanCode}
                  onChange={(e) => {
                    setScanCode(e.target.value);
                    setScanMsg("");
                  }}
                  placeholder="Scan / enter code"
                  aria-label="Scan or enter product code"
                />
                <button type="submit" className="btn sm">Add</button>
              </form>
            </div>
            {scanMsg ? <p className="tiny neg" style={{ marginBottom: 8 }}>{scanMsg}</p> : null}
            <div className="pill-row" style={{ marginBottom: 10 }}>
              <button
                type="button"
                className={`chip ${categoryFilter === "all" ? "active" : ""}`}
                onClick={() => setCategoryFilter("all")}
              >
                All
              </button>
              {categories.map((c) => (
                <button
                  type="button"
                  key={c}
                  className={`chip ${categoryFilter === c ? "active" : ""}`}
                  onClick={() => setCategoryFilter(c)}
                >
                  {c}
                </button>
              ))}
            </div>
            {productMatches.length === 0 ? (
              <p className="tiny muted">No products match this search.</p>
            ) : (
              <div className="pos-product-grid">
                {productMatches.map((item) => {
                  const stock = derived.stocks.get(item.id);
                  const qty = stock?.qty ?? 0;
                  const low = qty <= item.reorderLevel;
                  const inCart = lines.find((l) => l.itemId === item.id);
                  return (
                    <button
                      type="button"
                      key={item.id}
                      className={`pos-product ${inCart ? "in-cart" : ""}`}
                      onClick={() => addItemToCart(item.id)}
                    >
                      <div className="pos-product-top">
                        <strong>{item.name}</strong>
                        {inCart ? <span className="pos-cart-qty">{inCart.qty}</span> : null}
                      </div>
                      <div className="pos-product-code">{item.code} · {item.packNote || item.unit}</div>
                      <div className="pos-product-foot">
                        <span className="strong">{rs(isSale ? item.saleRate : item.purchaseRate)}</span>
                        <span className={low ? "pos-stock-low" : "muted"}>Stock {qty}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </Card>

        <Card>
          <CardHead
            title={isSale ? "Items sold" : "Items purchased"}
            sub={`${lines.length} line${lines.length === 1 ? "" : "s"}`}
            actions={
              lines.length ? (
                <Button size="sm" onClick={clearCart}>Clear cart</Button>
              ) : null
            }
          />
          <div className="card-body">
            {lines.length === 0 ? (
              <div className="pos-empty-cart">
                <Icon name="cart" />
                <strong>No items added</strong>
                <span>Search or click a product above to start this {isSale ? "sale" : "purchase"}.</span>
              </div>
            ) : (
              <>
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
                  const stockQty = stock?.qty ?? 0;
                  const short = line.qty > stockQty;
                  return (
                    <div className="doc-line" key={line.id}>
                      <div className="pos-cart-item">
                        <strong>{line.name}</strong>
                        <span className="tiny muted">{item?.code} · {item?.packNote || item?.unit}</span>
                      </div>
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
                      >
                        <Icon name="x" />
                      </button>
                      <span className={`doc-hint tiny ${short ? "neg" : "muted"}`}>
                        {short
                          ? `Only ${stockQty} ${item?.unit ?? ""} in stock`
                          : `In stock: ${stockQty} ${item?.unit ?? ""}`}
                      </span>
                    </div>
                  );
                })}
              </>
            )}
          </div>
        </Card>

        <div className="grid two">
          <Card>
            <CardHead title="Payment" sub={isSale ? "How much is the customer paying now?" : "How much are you paying now?"} />
            <div className="card-body">
              <div className="field-row">
                <Field label={isSale ? "Amount received (Rs)" : "Amount paid (Rs)"}>
                  <input
                    className="input money-input"
                    type="number"
                    step="0.01"
                    min="0"
                    value={paid}
                    onChange={(e) => setPayment(e.target.value)}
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
                <strong className={total - appliedPaid > 0 ? "neg" : "pos"}>
                  {rs(Math.max(0, round2(total - appliedPaid)))}
                </strong>
              </div>
              {isSale && change > 0 ? (
                <div className="stat-line">
                  <span>Change to return</span>
                  <strong className="pos">{rs(change)}</strong>
                </div>
              ) : null}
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
          {isSale ? (
            <Button icon="print" onClick={() => save(true)}>
              Save &amp; print
            </Button>
          ) : null}
          <Button variant="primary" icon="check" onClick={() => save(false)}>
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
        onSaved={(item) => {
          addItemObject(item);
          setItemModal(false);
        }}
      />
    </>
  );
}
