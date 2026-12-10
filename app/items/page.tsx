"use client";

import { useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { fmtDate, rs } from "@/lib/format";
import { Badge, Button, Card, CardHead, Empty, Modal, PageHead, SearchInput } from "@/components/ui";
import { ItemFormModal } from "@/components/forms";

export default function ItemsPage() {
  const { db, derived } = useStore();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [lowOnly, setLowOnly] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editId, setEditId] = useState<string | undefined>();
  const [historyId, setHistoryId] = useState<string | undefined>();

  const categories = useMemo(
    () => [...new Set(db.items.map((i) => i.category))].sort(),
    [db.items],
  );

  const rows = useMemo(() => {
    const list = db.items.map((item) => {
      const stock = derived.stocks.get(item.id);
      const qty = stock?.qty ?? 0;
      const cost = stock?.avgCost ?? item.purchaseRate;
      return {
        item,
        qty,
        cost,
        value: qty * cost,
        retail: qty * item.saleRate,
        low: qty <= item.reorderLevel,
        margin: item.saleRate - cost,
      };
    });
    const q = query.trim().toLowerCase();
    return list
      .filter((r) => {
        if (q && !`${r.item.name} ${r.item.code} ${r.item.category}`.toLowerCase().includes(q)) return false;
        if (category !== "all" && r.item.category !== category) return false;
        if (lowOnly && !r.low) return false;
        return true;
      })
      .sort((a, b) => b.value - a.value);
  }, [db.items, derived.stocks, query, category, lowOnly]);

  const totals = useMemo(() => {
    let value = 0;
    let retail = 0;
    let low = 0;
    for (const item of db.items) {
      const stock = derived.stocks.get(item.id);
      const qty = stock?.qty ?? 0;
      const cost = stock?.avgCost ?? item.purchaseRate;
      value += qty * cost;
      retail += qty * item.saleRate;
      if (qty <= item.reorderLevel) low += 1;
    }
    return { value, retail, low };
  }, [db.items, derived.stocks]);

  const history = useMemo(() => {
    if (!historyId) return [];
    const moves: Array<{ date: string; type: string; ref: string; qty: number; rate: number; party: string }> = [];
    for (const bill of db.purchases) {
      const line = bill.lines.find((l) => l.itemId === historyId);
      if (line) {
        const party = db.parties.find((p) => p.id === bill.partyId);
        moves.push({ date: bill.date, type: "Purchase", ref: bill.number, qty: line.qty, rate: line.rate, party: party?.businessName || "" });
      }
    }
    for (const sale of db.sales) {
      const line = sale.lines.find((l) => l.itemId === historyId);
      if (line) {
        const party = db.parties.find((p) => p.id === sale.partyId);
        moves.push({ date: sale.date, type: "Sale", ref: sale.number, qty: -line.qty, rate: line.rate, party: party?.businessName || "" });
      }
    }
    return moves.sort((a, b) => b.date.localeCompare(a.date));
  }, [historyId, db]);

  const historyItem = db.items.find((i) => i.id === historyId);

  return (
    <>
      <PageHead
        title="Items & stock"
        subtitle="Stock, average cost and margins are calculated from your purchases and sales automatically."
        actions={<Button variant="primary" icon="plus" onClick={() => { setEditId(undefined); setFormOpen(true); }}>New item</Button>}
      />

      <div className="grid three" style={{ marginBottom: 14 }}>
        <Card pad>
          <div className="kpi-label">Stock value at cost</div>
          <div className="kpi-value" style={{ fontSize: 21 }}>{rs(totals.value)}</div>
          <div className="tiny muted" style={{ marginTop: 3 }}>{db.items.length} items in catalogue</div>
        </Card>
        <Card pad>
          <div className="kpi-label">Retail value</div>
          <div className="kpi-value" style={{ fontSize: 21 }}>{rs(totals.retail)}</div>
          <div className="tiny muted" style={{ marginTop: 3 }}>Potential margin {rs(totals.retail - totals.value)}</div>
        </Card>
        <Card pad>
          <div className="kpi-label">Low stock items</div>
          <div className="kpi-value" style={{ fontSize: 21 }}>{totals.low}</div>
          <div className="tiny muted" style={{ marginTop: 3 }}>At or below reorder level</div>
        </Card>
      </div>

      <Card>
        <CardHead
          title="Catalogue"
          sub={`${rows.length} items`}
          actions={<SearchInput value={query} onChange={setQuery} placeholder="Search item, code, category" />}
        />
        <div className="card-body" style={{ paddingTop: 10, paddingBottom: 10, borderBottom: "1px solid var(--line)" }}>
          <div className="row wrap">
            <button type="button" className={`chip ${category === "all" ? "active" : ""}`} onClick={() => setCategory("all")}>All</button>
            {categories.map((c) => (
              <button type="button" key={c} className={`chip ${category === c ? "active" : ""}`} onClick={() => setCategory(c)}>{c}</button>
            ))}
            <label className="check" style={{ marginLeft: "auto" }}>
              <input type="checkbox" checked={lowOnly} onChange={(e) => setLowOnly(e.target.checked)} />
              Low stock only
            </label>
          </div>
        </div>

        {rows.length === 0 ? (
          <Empty icon="box" title="No items match" text="Change the filters or add a new item." action={<Button variant="primary" icon="plus" onClick={() => setFormOpen(true)}>New item</Button>} />
        ) : (
          <div className="table-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Item</th>
                  <th className="hide-sm">Category</th>
                  <th className="right">Stock</th>
                  <th className="right hide-sm">Avg cost</th>
                  <th className="right hide-sm">Value</th>
                  <th className="right hide-sm">Sale rate</th>
                  <th className="right hide-sm">Margin</th>
                  <th className="hide-sm">Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map(({ item, qty, cost, value, margin, low }) => (
                  <tr key={item.id}>
                    <td>
                      <button type="button" className="row" style={{ background: "none", border: 0, padding: 0, cursor: "pointer", textAlign: "left", color: "inherit" }} onClick={() => setHistoryId(item.id)}>
                        <div className="truncate">
                          <span className="strong">{item.name}</span>
                          <span className="cell-sub">{item.code} · {item.packNote || item.unit}</span>
                        </div>
                      </button>
                    </td>
                    <td className="muted nowrap hide-sm">{item.category}</td>
                    <td className="right num strong">
                      {qty} <span className="tiny muted">{item.unit}</span>
                    </td>
                    <td className="right num hide-sm">{rs(cost)}</td>
                    <td className="right num strong hide-sm">{rs(value)}</td>
                    <td className="right num hide-sm">{rs(item.saleRate)}</td>
                    <td className="right num hide-sm">{margin >= 0 ? <span className="pos">{rs(margin)}</span> : <span className="neg">{rs(margin)}</span>}</td>
                    <td className="hide-sm">{qty <= 0 ? <Badge tone="red">Out</Badge> : low ? <Badge tone="amber">Low</Badge> : <Badge tone="green">OK</Badge>}</td>
                    <td className="right">
                      <Button size="sm" icon="edit" onClick={() => { setEditId(item.id); setFormOpen(true); }}>Edit</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <ItemFormModal open={formOpen} onClose={() => setFormOpen(false)} itemId={editId} />

      <Modal
        open={Boolean(historyId)}
        onClose={() => setHistoryId(undefined)}
        title={historyItem?.name || "Stock history"}
        subtitle="Every purchase and sale that moved this item"
        size="wide"
        footer={<Button onClick={() => setHistoryId(undefined)}>Close</Button>}
      >
        <div className="table-wrap">
          <table className="tbl compact">
            <thead>
              <tr>
                <th>Date</th>
                <th>Type</th>
                <th>Reference</th>
                <th>Party</th>
                <th className="right">In</th>
                <th className="right">Out</th>
                <th className="right">Rate</th>
              </tr>
            </thead>
            <tbody>
              {history.map((move, index) => (
                <tr key={`${move.ref}-${index}`}>
                  <td className="nowrap muted">{fmtDate(move.date)}</td>
                  <td><Badge tone={move.type === "Purchase" ? "blue" : "green"}>{move.type}</Badge></td>
                  <td className="strong">{move.ref}</td>
                  <td className="truncate">{move.party}</td>
                  <td className="right num">{move.qty > 0 ? move.qty : "—"}</td>
                  <td className="right num">{move.qty < 0 ? -move.qty : "—"}</td>
                  <td className="right num">{rs(move.rate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {history.length === 0 ? <p className="small muted" style={{ padding: 16 }}>No movement yet for this item.</p> : null}
        </div>
      </Modal>
    </>
  );
}
