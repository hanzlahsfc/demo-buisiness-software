"use client";

import { useEffect, useRef, useState } from "react";
import { useStore } from "@/lib/store";
import { rs, todayISO } from "@/lib/format";
import { Button, Card, CardHead, Confirm, Field, Notice, PageHead } from "@/components/ui";

export default function SettingsPage() {
  const { db, ready, actions, derived } = useStore();
  const [form, setForm] = useState(db.company);
  const [saved, setSaved] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [importMsg, setImportMsg] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setForm(db.company);
  }, [db.company]);

  const save = () => {
    actions.updateCompany({
      name: form.name.trim() || "My Business",
      tagline: form.tagline.trim(),
      address: form.address.trim(),
      city: form.city.trim(),
      phone: form.phone.trim(),
      email: form.email.trim(),
      ntn: form.ntn.trim(),
      openingCash: Number(form.openingCash) || 0,
      openingBank: Number(form.openingBank) || 0,
    });
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2200);
  };

  const exportBackup = () => {
    const blob = new Blob([actions.exportDb()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `bismillah-backup-${todayISO()}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    // Revoking immediately can cancel the download before the browser reads the blob.
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  const importBackup = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = actions.importDb(String(reader.result || ""));
      setImportMsg(result.ok ? "Backup restored on this device." : result.error || "Could not restore this file.");
      window.setTimeout(() => setImportMsg(""), 4000);
    };
    reader.readAsText(file);
  };

  return (
    <>
      <PageHead
        title="Settings"
        subtitle="Business details, opening balances and backup. Data is saved in this browser."
        actions={<Button variant="primary" icon="check" onClick={save}>Save changes</Button>}
      />

      {saved ? (
        <div style={{ marginBottom: 14 }}>
          <Notice tone="good" icon="check">Business details saved.</Notice>
        </div>
      ) : null}
      {importMsg ? (
        <div style={{ marginBottom: 14 }}>
          <Notice icon="upload">{importMsg}</Notice>
        </div>
      ) : null}

      <div className="grid two">
        <Card>
          <CardHead title="Business profile" sub="Shown on invoices and statements" />
          <div className="card-body">
            <Field label="Business name">
              <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </Field>
            <Field label="Tagline">
              <input className="input" style={{ marginTop: 10 }} value={form.tagline} onChange={(e) => setForm({ ...form, tagline: e.target.value })} />
            </Field>
            <Field label="Address">
              <input className="input" style={{ marginTop: 10 }} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            </Field>
            <div className="field-row" style={{ marginTop: 10 }}>
              <Field label="City">
                <input className="input" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
              </Field>
              <Field label="Phone">
                <input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </Field>
            </div>
            <div className="field-row" style={{ marginTop: 10 }}>
              <Field label="Email">
                <input className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </Field>
              <Field label="NTN">
                <input className="input" value={form.ntn} onChange={(e) => setForm({ ...form, ntn: e.target.value })} />
              </Field>
            </div>
            <div className="divider" />
            <Button variant="primary" icon="check" onClick={save}>Save business profile</Button>
          </div>
        </Card>

        <div className="grid" style={{ gridTemplateColumns: "minmax(0,1fr)", gap: 14, alignContent: "start" }}>
          <Card>
            <CardHead title="Opening balances" sub="Starting position when you began using this software" />
            <div className="card-body">
              <div className="field-row">
                <Field label="Opening cash in hand (Rs)">
                  <input
                    className="input money-input"
                    type="number"
                    value={form.openingCash}
                    onChange={(e) => setForm({ ...form, openingCash: Number(e.target.value) })}
                  />
                </Field>
                <Field label="Opening bank balance (Rs)">
                  <input
                    className="input money-input"
                    type="number"
                    value={form.openingBank}
                    onChange={(e) => setForm({ ...form, openingBank: Number(e.target.value) })}
                  />
                </Field>
              </div>
              <p className="tiny muted" style={{ marginTop: 8 }}>
                Current cash {rs(derived.totals.cash)} · bank {rs(derived.totals.bank)}. Changing opening balances shifts every figure.
              </p>
              <Button icon="check" onClick={save} style={{ marginTop: 10 }}>Apply opening balances</Button>
            </div>
          </Card>

          <Card>
            <CardHead title="Backup & restore" sub="Move your data to another device" />
            <div className="card-body">
              <p className="small muted" style={{ marginBottom: 10 }}>
                Download a JSON backup before clearing the browser, or restore a backup onto this device.
              </p>
              <div className="row wrap">
                <Button icon="download" onClick={exportBackup}>Download backup</Button>
                <Button icon="upload" onClick={() => fileRef.current?.click()}>Restore backup</Button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="application/json,.json"
                  style={{ display: "none" }}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) importBackup(file);
                    e.target.value = "";
                  }}
                />
              </div>
            </div>
          </Card>

          <Card>
            <CardHead title="Demo data" sub="Reset to the sample wholesale business" />
            <div className="card-body">
              <p className="small muted" style={{ marginBottom: 10 }}>
                This replaces everything on this device with fresh sample customers, suppliers, items, invoices, bills and expenses.
              </p>
              <Button variant="danger" icon="refresh" onClick={() => setResetOpen(true)}>Reset demo data</Button>
            </div>
          </Card>

          <Card>
            <CardHead title="About" />
            <div className="card-body">
              <div className="stat-line"><span>Version</span><strong>1.0</strong></div>
              <div className="stat-line"><span>Documents</span><strong>{db.sales.length + db.purchases.length + db.receipts.length + db.payments.length + db.expenses.length}</strong></div>
              <div className="stat-line"><span>Customers</span><strong>{db.parties.filter((p) => p.kind !== "supplier").length}</strong></div>
              <div className="stat-line"><span>Suppliers</span><strong>{db.parties.filter((p) => p.kind !== "customer").length}</strong></div>
              <div className="stat-line"><span>Items</span><strong>{db.items.length}</strong></div>
              <div className="stat-line"><span>Storage</span><strong>{ready ? "This browser" : "Loading"}</strong></div>
              <p className="tiny muted" style={{ marginTop: 10 }}>
                Single-entry friendly, double-entry correct. Every invoice, bill, receipt, payment and expense posts both sides of the ledger automatically.
              </p>
            </div>
          </Card>
        </div>
      </div>

      <Confirm
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        onConfirm={() => actions.resetDemo()}
        title="Reset to demo data?"
        message="All invoices, bills, ledgers and expenses on this device will be replaced with the sample wholesale business. Download a backup first if you need it."
        confirmLabel="Reset everything"
      />
    </>
  );
}
