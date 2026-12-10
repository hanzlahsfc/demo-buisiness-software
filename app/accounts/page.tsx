"use client";

import { useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { accountLabel, accountLedger, round2 } from "@/lib/accounting";
import type { AccountCode } from "@/lib/types";
import { fmtDate, rs } from "@/lib/format";
import { Badge, Button, Card, CardHead, Empty, PageHead, Stat } from "@/components/ui";

const GROUPS: Array<{ title: string; codes: AccountCode[] }> = [
  { title: "Cash & bank", codes: ["cash", "bank"] },
  { title: "Receivables & payables", codes: ["receivable", "payable"] },
  { title: "Stock", codes: ["inventory"] },
  { title: "Income", codes: ["sales"] },
  { title: "Cost of sales", codes: ["cogs"] },
  { title: "Equity", codes: ["opening"] },
];

export default function AccountsPage() {
  const { db, derived } = useStore();
  const [selected, setSelected] = useState<AccountCode>("cash");

  const accounts = derived.accounts;
  const byCode = useMemo(() => new Map(accounts.map((a) => [a.code, a])), [accounts]);

  const expenseCodes = accounts
    .map((a) => a.code)
    .filter((c) => c.startsWith("expense:"))
    .sort();

  const ledger = useMemo(() => accountLedger(derived.postings, selected), [derived.postings, selected]);

  const totals = derived.totals;

  const debitTotal = round2(accounts.reduce((s, a) => s + a.debit, 0));
  const creditTotal = round2(accounts.reduce((s, a) => s + a.credit, 0));

  const rowFor = (code: AccountCode) => byCode.get(code);

  return (
    <>
      <PageHead
        title="Chart of accounts"
        subtitle="Every document posts double entry automatically. Click any account to see its ledger."
        actions={<Button icon="print" onClick={() => window.print()}>Print</Button>}
      />

      <div className="grid kpi" style={{ marginBottom: 14 }}>
        <Stat label="Cash in hand" value={rs(totals.cash)} icon="wallet" />
        <Stat label="Bank balance" value={rs(totals.bank)} icon="bank" tone="blue" />
        <Stat label="Accounts receivable" value={rs(totals.receivable)} icon="arrowDownLeft" tone="red" />
        <Stat label="Accounts payable" value={rs(totals.payable)} icon="arrowUpRight" tone="amber" />
      </div>

      <div className="grid side-main">
        <Card>
          <CardHead title="Accounts" sub="Assets, liabilities, income and expenses" />
          <div className="card-body" style={{ paddingTop: 10 }}>
            {GROUPS.map((group) => (
              <div key={group.title} style={{ marginBottom: 14 }}>
                <div className="label" style={{ marginBottom: 6 }}>{group.title}</div>
                {group.codes.map((code) => {
                  const row = rowFor(code);
                  return (
                    <button
                      type="button"
                      key={code}
                      onClick={() => setSelected(code)}
                      style={{
                        display: "flex",
                        width: "100%",
                        alignItems: "center",
                        gap: 8,
                        justifyContent: "space-between",
                        padding: "7px 9px",
                        borderRadius: 8,
                        border: "1px solid transparent",
                        background: selected === code ? "var(--brand-soft)" : "transparent",
                        cursor: "pointer",
                        color: "inherit",
                        fontSize: 12.8,
                      }}
                    >
                      <span className={selected === code ? "strong" : ""}>{accountLabel(code)}</span>
                      <span className="num small">{rs((row?.balance ?? 0) * (code === "sales" || code === "opening" ? -1 : 1))}</span>
                    </button>
                  );
                })}
              </div>
            ))}

            <div className="label" style={{ marginBottom: 6 }}>Expenses</div>
            {expenseCodes.map((code) => {
              const row = rowFor(code);
              return (
                <button
                  type="button"
                  key={code}
                  onClick={() => setSelected(code)}
                  style={{
                    display: "flex",
                    width: "100%",
                    alignItems: "center",
                    gap: 8,
                    justifyContent: "space-between",
                    padding: "7px 9px",
                    borderRadius: 8,
                    border: "1px solid transparent",
                    background: selected === code ? "var(--brand-soft)" : "transparent",
                    cursor: "pointer",
                    color: "inherit",
                    fontSize: 12.8,
                  }}
                >
                  <span className={selected === code ? "strong" : ""}>{accountLabel(code)}</span>
                  <span className="num small">{rs(row?.balance ?? 0)}</span>
                </button>
              );
            })}
          </div>
        </Card>

        <Card>
          <CardHead
            title={accountLabel(selected)}
            sub={`${ledger.length} postings`}
            actions={<Badge tone="teal">Live ledger</Badge>}
          />
          {ledger.length === 0 ? (
            <Empty icon="book" title="No postings yet" text="This account will fill up as you record documents." />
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
                  {ledger.map((row, index) => (
                    <tr key={`${row.refNo}-${index}`}>
                      <td className="nowrap muted">{row.date === "2000-01-01" ? "Opening" : fmtDate(row.date)}</td>
                      <td className="strong nowrap">{row.refNo}</td>
                      <td className="truncate">{row.description}</td>
                      <td className="right num">{row.debit ? rs(row.debit) : "—"}</td>
                      <td className="right num">{row.credit ? rs(row.credit) : "—"}</td>
                      <td className="right num strong">{rs(row.balance)}</td>
                    </tr>
                  ))}
                  <tr className="total">
                    <td colSpan={3}>Closing balance</td>
                    <td className="right num">{rs(ledger.reduce((s, r) => s + r.debit, 0))}</td>
                    <td className="right num">{rs(ledger.reduce((s, r) => s + r.credit, 0))}</td>
                    <td className="right num">{rs(ledger[ledger.length - 1]?.balance ?? 0)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      <Card style={{ marginTop: 14 }}>
        <CardHead
          title="Trial balance"
          sub="All accounts, all documents"
          actions={
            debitTotal === creditTotal ? <Badge tone="green">Balanced</Badge> : <Badge tone="red">Out by {rs(debitTotal - creditTotal)}</Badge>
          }
        />
        <div className="table-wrap">
          <table className="tbl compact">
            <thead>
              <tr>
                <th>Account</th>
                <th>Type</th>
                <th className="right">Debit</th>
                <th className="right">Credit</th>
                <th className="right">Balance</th>
              </tr>
            </thead>
            <tbody>
              {accounts.map((a) => {
                const isCreditNature = a.code === "sales" || a.code === "payable" || a.code === "opening";
                return (
                  <tr key={a.code}>
                    <td className="strong">{accountLabel(a.code)}</td>
                    <td className="muted">{a.code.startsWith("expense:") ? "Expense" : isCreditNature ? "Credit" : "Debit"}</td>
                    <td className="right num">{rs(a.debit)}</td>
                    <td className="right num">{rs(a.credit)}</td>
                    <td className="right num strong">{rs(isCreditNature ? -a.balance : a.balance)}</td>
                  </tr>
                );
              })}
              <tr className="total">
                <td colSpan={2}>Total</td>
                <td className="right num">{rs(debitTotal)}</td>
                <td className="right num">{rs(creditTotal)}</td>
                <td className="right num">{rs(debitTotal - creditTotal)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </Card>

      <p className="tiny muted" style={{ marginTop: 10 }}>
        {db.sales.length} invoices · {db.purchases.length} bills · {db.receipts.length} receipts · {db.payments.length} payments · {db.expenses.length} expenses
      </p>
    </>
  );
}
