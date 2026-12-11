"use client";

import { useEffect, useMemo, useState } from "react";
import type { Item, Party, PartyKind } from "@/lib/types";
import { expenseCategories, itemUnits, useStore, type ExpenseInput } from "@/lib/store";
import { Button, Field, Modal, Notice } from "./ui";
import { rs, todayISO } from "@/lib/format";
import { round2 } from "@/lib/accounting";

const num = (v: string) => {
  const n = Number(v.replace(/,/g, ""));
  return v.trim() === "" || !Number.isFinite(n) ? 0 : n;
};

/* ------------------------------------------------------------------ */
/* party form                                                          */
/* ------------------------------------------------------------------ */

export function PartyFormModal({
  open,
  onClose,
  kind,
  party,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  kind: PartyKind;
  party?: Party;
  onSaved?: (p: Party) => void;
}) {
  const { actions } = useStore();
  const [businessName, setBusinessName] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("Lahore");
  const [address, setAddress] = useState("");
  const [creditDays, setCreditDays] = useState("15");
  const [opening, setOpening] = useState("0");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setBusinessName(party?.businessName ?? "");
    setName(party?.name ?? "");
    setPhone(party?.phone ?? "");
    setCity(party?.city ?? "Lahore");
    setAddress(party?.address ?? "");
    setCreditDays(String(party?.creditDays ?? 15));
    setOpening(
      String(
        kind === "supplier" ? party?.openingPayable ?? 0 : party?.openingReceivable ?? 0,
      ),
    );
    setNotes(party?.notes ?? "");
    setError("");
  }, [open, party, kind]);

  const submit = () => {
    if (!businessName.trim() && !name.trim()) {
      setError("Please enter a name.");
      return;
    }
    const payload = {
      kind,
      businessName: businessName.trim(),
      name: name.trim(),
      phone: phone.trim(),
      city: city.trim(),
      address: address.trim(),
      creditDays: Number(creditDays) || 0,
      openingReceivable: kind === "supplier" ? 0 : num(opening),
      openingPayable: kind === "supplier" ? num(opening) : 0,
      notes: notes.trim(),
    };
    if (party) {
      actions.updateParty(party.id, payload);
      onSaved?.({ ...party, ...payload });
    } else {
      const created = actions.addParty(payload);
      onSaved?.(created);
    }
    onClose();
  };

  const openingLabel =
    kind === "supplier" ? "Opening balance you owe them (Rs)" : "Opening balance they owe you (Rs)";

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={party ? "Edit account" : kind === "supplier" ? "New supplier" : "New customer"}
      subtitle={
        kind === "supplier"
          ? "Their payable ledger is created automatically from the opening balance and every bill."
          : "Their receivable ledger is created automatically from the opening balance and every invoice."
      }
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" type="submit" form="party-form">
            {party ? "Save changes" : "Create account"}
          </Button>
        </>
      }
    >
      <form
        id="party-form"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div className="field-row">
          <Field label={kind === "supplier" ? "Business / firm name" : "Shop name"}>
            <input
              className="input"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder="e.g. Malik Kiryana Store"
              autoFocus
            />
          </Field>
          <Field label="Contact person">
            <input
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Muhammad Asif"
            />
          </Field>
        </div>

        <div className="field-row" style={{ marginTop: 12 }}>
          <Field label="Phone">
            <input
              className="input"
              type="tel"
              inputMode="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="0300 1234567"
            />
          </Field>
          <Field label="City / area">
            <input className="input" value={city} onChange={(e) => setCity(e.target.value)} />
          </Field>
        </div>

        <div style={{ marginTop: 12 }}>
          <Field label="Address">
            <input
              className="input"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Street, market, city"
            />
          </Field>
        </div>

        <div className="field-row" style={{ marginTop: 12 }}>
          <Field label="Credit days">
            <input
              className="input"
              type="number"
              min={0}
              value={creditDays}
              onChange={(e) => setCreditDays(e.target.value)}
            />
          </Field>
          <Field label={openingLabel}>
            <input
              className="input money-input"
              type="number"
              step="0.01"
              value={opening}
              onChange={(e) => setOpening(e.target.value)}
            />
          </Field>
        </div>

        <div style={{ marginTop: 12 }}>
          <Field label="Notes">
            <textarea
              className="textarea"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Delivery instructions, tax status, anything useful"
            />
          </Field>
        </div>

        {error ? (
          <div style={{ marginTop: 12 }}>
            <Notice tone="warn">{error}</Notice>
          </div>
        ) : null}
      </form>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* item form                                                           */
/* ------------------------------------------------------------------ */

export function ItemFormModal({
  open,
  onClose,
  itemId,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  itemId?: string;
  onSaved?: (item: Item) => void;
}) {
  const { db, actions } = useStore();
  const item = useMemo(() => db.items.find((i) => i.id === itemId), [db.items, itemId]);

  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [category, setCategory] = useState("Grocery");
  const [unit, setUnit] = useState("carton");
  const [packNote, setPackNote] = useState("");
  const [purchaseRate, setPurchaseRate] = useState("0");
  const [saleRate, setSaleRate] = useState("0");
  const [openingQty, setOpeningQty] = useState("0");
  const [openingCost, setOpeningCost] = useState("0");
  const [reorderLevel, setReorderLevel] = useState("0");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setName(item?.name ?? "");
    setCode(item?.code ?? "");
    setCategory(item?.category ?? "Grocery");
    setUnit(item?.unit ?? "carton");
    setPackNote(item?.packNote ?? "");
    setPurchaseRate(String(item?.purchaseRate ?? 0));
    setSaleRate(String(item?.saleRate ?? 0));
    setOpeningQty(String(item?.openingQty ?? 0));
    setOpeningCost(String(item?.openingCost ?? 0));
    setReorderLevel(String(item?.reorderLevel ?? 0));
    setError("");
  }, [open, item]);

  const submit = () => {
    if (!name.trim()) {
      setError("Item name is required.");
      return;
    }
    const payload = {
      name: name.trim(),
      code: code.trim() || name.trim().slice(0, 6).toUpperCase().replace(/\s+/g, "-"),
      category: category.trim() || "General",
      unit,
      packNote: packNote.trim(),
      purchaseRate: num(purchaseRate),
      saleRate: num(saleRate),
      openingQty: num(openingQty),
      openingCost: num(openingCost),
      reorderLevel: num(reorderLevel),
    };
    if (item) {
      const updated = { ...item, ...payload };
      actions.updateItem(item.id, payload);
      onSaved?.(updated);
    } else {
      const created = actions.addItem(payload);
      onSaved?.(created);
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={item ? "Edit item" : "New item"}
      subtitle="Rates are defaults. You can always change the rate on an invoice or bill."
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" type="submit" form="item-form">
            {item ? "Save item" : "Add item"}
          </Button>
        </>
      }
    >
      <form
        id="item-form"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <Field label="Item name">
          <input
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Basmati Rice 5kg"
            autoFocus
          />
        </Field>
        <div className="field-row" style={{ marginTop: 12 }}>
          <Field label="Code / SKU">
            <input className="input" value={code} onChange={(e) => setCode(e.target.value)} placeholder="RICE-BAS5" />
          </Field>
          <Field label="Category">
            <input className="input" value={category} onChange={(e) => setCategory(e.target.value)} />
          </Field>
        </div>
        <div className="field-row" style={{ marginTop: 12 }}>
          <Field label="Unit">
            <select className="select" value={unit} onChange={(e) => setUnit(e.target.value)}>
              {itemUnits.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Pack note">
            <input
              className="input"
              value={packNote}
              onChange={(e) => setPackNote(e.target.value)}
              placeholder="e.g. 12 x 1kg"
            />
          </Field>
        </div>
        <div className="field-row" style={{ marginTop: 12 }}>
          <Field label="Purchase rate (Rs)">
            <input
              className="input money-input"
              type="number"
              step="0.01"
              value={purchaseRate}
              onChange={(e) => setPurchaseRate(e.target.value)}
            />
          </Field>
          <Field label="Sale rate (Rs)">
            <input
              className="input money-input"
              type="number"
              step="0.01"
              value={saleRate}
              onChange={(e) => setSaleRate(e.target.value)}
            />
          </Field>
        </div>
        <div className="field-row three" style={{ marginTop: 12 }}>
          <Field label="Opening qty">
            <input
              className="input money-input"
              type="number"
              step="0.01"
              value={openingQty}
              onChange={(e) => setOpeningQty(e.target.value)}
            />
          </Field>
          <Field label="Opening cost / unit">
            <input
              className="input money-input"
              type="number"
              step="0.01"
              value={openingCost}
              onChange={(e) => setOpeningCost(e.target.value)}
            />
          </Field>
          <Field label="Reorder level">
            <input
              className="input money-input"
              type="number"
              step="0.01"
              value={reorderLevel}
              onChange={(e) => setReorderLevel(e.target.value)}
            />
          </Field>
        </div>
        {error ? (
          <div style={{ marginTop: 12 }}>
            <Notice tone="warn">{error}</Notice>
          </div>
        ) : null}
      </form>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* payment / receipt form                                              */
/* ------------------------------------------------------------------ */

export function PaymentFormModal({
  open,
  onClose,
  direction,
  presetPartyId,
}: {
  open: boolean;
  onClose: () => void;
  direction: "in" | "out";
  presetPartyId?: string;
}) {
  const { db, derived, actions } = useStore();
  const parties = useMemo(
    () =>
      db.parties.filter((p) =>
        direction === "in" ? p.kind !== "supplier" : p.kind !== "customer",
      ),
    [db.parties, direction],
  );

  const [partyId, setPartyId] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayISO());
  const [method, setMethod] = useState<"cash" | "bank">("cash");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    const initial = presetPartyId || parties[0]?.id || "";
    setPartyId(initial);
    const net = initial ? derived.balances.get(initial) : undefined;
    const due = direction === "in" ? net?.receivable ?? 0 : net?.payable ?? 0;
    setAmount(due > 0 ? String(Math.round(due)) : "");
    setDate(todayISO());
    setMethod("cash");
    setNote("");
    setError("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, presetPartyId]);

  const net = partyId ? derived.balances.get(partyId) : undefined;
  const due = direction === "in" ? net?.receivable ?? 0 : net?.payable ?? 0;

  const submit = () => {
    const value = num(amount);
    if (!partyId) {
      setError("Choose a party first.");
      return;
    }
    if (value <= 0) {
      setError("Enter an amount greater than zero.");
      return;
    }
    const payload = { partyId, amount: round2(value), date, method, note: note.trim() };
    if (direction === "in") actions.addReceipt(payload);
    else actions.addPayment(payload);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={direction === "in" ? "Receive payment" : "Pay supplier"}
      subtitle={
        direction === "in"
          ? "Money received from a customer is posted to their ledger and to cash or bank."
          : "Money paid to a supplier is posted to their ledger and to cash or bank."
      }
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" type="submit" form="payment-form">
            {direction === "in" ? "Save receipt" : "Save payment"}
          </Button>
        </>
      }
    >
      <form
        id="payment-form"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <Field label={direction === "in" ? "Customer" : "Supplier"}>
          <select
            className="select"
            value={partyId}
            onChange={(e) => {
              const id = e.target.value;
              setPartyId(id);
              const row = id ? derived.balances.get(id) : undefined;
              const nextDue = direction === "in" ? row?.receivable ?? 0 : row?.payable ?? 0;
              setAmount(nextDue > 0 ? String(Math.round(nextDue)) : "");
            }}
          >
            {parties.map((p) => (
              <option key={p.id} value={p.id}>
                {p.businessName || p.name}
              </option>
            ))}
          </select>
        </Field>

        <div className="stat-line" style={{ marginTop: 8 }}>
          <span>{direction === "in" ? "Outstanding receivable" : "Outstanding payable"}</span>
          <strong>{rs(due)}</strong>
        </div>

        <div className="field-row" style={{ marginTop: 12 }}>
          <Field label="Amount (Rs)">
            <input
              className="input money-input"
              type="number"
              step="0.01"
              min="0"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              autoFocus
            />
          </Field>
          <Field label="Date">
            <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
        </div>

        <div className="field-row" style={{ marginTop: 12 }}>
          <Field label="Paid into / from">
            <select
              className="select"
              value={method}
              onChange={(e) => setMethod(e.target.value as "cash" | "bank")}
            >
              <option value="cash">Cash</option>
              <option value="bank">Bank</option>
            </select>
          </Field>
          <Field label="Note">
            <input className="input" value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
        </div>

        {error ? (
          <div style={{ marginTop: 12 }}>
            <Notice tone="warn">{error}</Notice>
          </div>
        ) : null}
      </form>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* expense form                                                        */
/* ------------------------------------------------------------------ */

export function ExpenseFormModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { actions } = useStore();
  const [category, setCategory] = useState("Utilities");
  const [custom, setCustom] = useState("");
  const [paidTo, setPaidTo] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayISO());
  const [method, setMethod] = useState<"cash" | "bank">("cash");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setCategory("Utilities");
    setCustom("");
    setPaidTo("");
    setAmount("");
    setDate(todayISO());
    setMethod("cash");
    setNote("");
    setError("");
  }, [open]);

  const submit = () => {
    const value = num(amount);
    const cat = category === "__custom" ? custom.trim() : category;
    if (!cat) {
      setError("Choose or type an expense category.");
      return;
    }
    if (value <= 0) {
      setError("Enter an amount greater than zero.");
      return;
    }
    const payload: ExpenseInput = {
      category: cat,
      paidTo: paidTo.trim(),
      amount: round2(value),
      date,
      method,
      note: note.trim(),
    };
    actions.addExpense(payload);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Record expense"
      subtitle="Expenses are posted to their category account and reduce cash or bank."
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" type="submit" form="expense-form">
            Save expense
          </Button>
        </>
      }
    >
      <form
        id="expense-form"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div className="field-row">
          <Field label="Category">
            <select className="select" value={category} onChange={(e) => setCategory(e.target.value)}>
              {expenseCategories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
              <option value="__custom">Other (type below)</option>
            </select>
          </Field>
          <Field label="Amount (Rs)">
            <input
              className="input money-input"
              type="number"
              step="0.01"
              min="0"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              autoFocus
            />
          </Field>
        </div>

        {category === "__custom" ? (
          <Field label="Category name">
            <input
              className="input"
              style={{ marginTop: 12 }}
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              placeholder="e.g. Loader charges"
            />
          </Field>
        ) : null}

        <div className="field-row" style={{ marginTop: 12 }}>
          <Field label="Paid to">
            <input
              className="input"
              value={paidTo}
              onChange={(e) => setPaidTo(e.target.value)}
              placeholder="Vendor, staff, shop owner"
            />
          </Field>
          <Field label="Date">
            <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
        </div>

        <div className="field-row" style={{ marginTop: 12 }}>
          <Field label="Paid from">
            <select
              className="select"
              value={method}
              onChange={(e) => setMethod(e.target.value as "cash" | "bank")}
            >
              <option value="cash">Cash</option>
              <option value="bank">Bank</option>
            </select>
          </Field>
          <Field label="Note">
            <input className="input" value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
        </div>

        {error ? (
          <div style={{ marginTop: 12 }}>
            <Notice tone="warn">{error}</Notice>
          </div>
        ) : null}
      </form>
    </Modal>
  );
}
