# Bismillah Business Suite

A complete, mobile-first business account book for a wholesaler or general store. Sales, purchases, customers, suppliers, stock, receivables, payables, expenses and full double-entry accounts, all from one set of simple entries.

Built with Next.js 16 (App Router), React 19 and TypeScript. No database or server is required: data lives in the browser and can be backed up or restored as JSON.

## What it does

Create a supplier, enter the bill with rates, and the supplier ledger, stock, payable account and cash/bank are updated automatically. Every document posts both sides of the ledger, so the trial balance always matches.

| Area | Included |
| --- | --- |
| Sales | Invoices with line items, per-line rates, discount, freight, part payment, credit balance, printable invoice |
| Purchases | Supplier bills with rates, stock-in, automatic payable, printable bill |
| Customers | Running ledger, receivable, ageing, lifetime sales, statement printing |
| Suppliers | Running ledger, payable, ageing, purchase history |
| Stock | Items, units, pack notes, average cost, stock value, reorder level, movement history |
| Receipts | Money received from customers, posted to their ledger and cash/bank |
| Payments | Money paid to suppliers, posted to their ledger and cash/bank |
| Expenses | Rent, salaries, transport, utilities and custom categories, cash or bank |
| Accounts | Chart of accounts, account ledgers, trial balance, cash and bank books |
| Reports | Receivable and payable ageing, sales register, purchase register, item profit, stock valuation, profit and loss, day book |
| Settings | Business profile, opening balances, JSON backup and restore, reset demo data |

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000.

The app starts with a realistic sample wholesale business (18 items, 10 customers, 6 suppliers, 78 invoices, 30 purchase bills, receipts, payments and 34 expenses) so every screen has something to show. Use **Settings → Reset demo data** at any time.

```bash
npm run build
npm run start
```

## Deploy

Import the repository into Vercel and deploy. No environment variables are needed. The app is fully static and client-rendered.

## How the accounting works

Every document is converted into double-entry postings by `lib/accounting.ts`:

| Document | Debit | Credit |
| --- | --- | --- |
| Sale invoice | Cash / bank (paid) + accounts receivable (balance) + cost of goods sold | Sales + inventory |
| Purchase bill | Inventory | Cash / bank (paid) + accounts payable (balance) |
| Customer receipt | Cash / bank | Accounts receivable |
| Supplier payment | Accounts payable | Cash / bank |
| Expense | Expense category | Cash / bank |
| Opening balances | Assets (cash, bank, stock, receivable) | Opening equity / payable |

Party balances, ageing, stock value, profit and the trial balance are all derived from those postings, so they can never go out of sync with the documents.

Stock uses a weighted average landed cost per item: `(opening value + purchase value after bill discount and freight) / (opening qty + purchased qty)`. That keeps the stock valuation equal to the inventory account in the ledger.

## Project layout

```
app/                 pages (dashboard, sales, purchases, parties, items, receipts,
                     payments, expenses, accounts, reports, settings)
components/          shell, UI kit, document editor, document view, party account, forms
lib/accounting.ts    postings, balances, ledgers, ageing, profit and loss
lib/seed.ts          sample wholesale business
lib/store.tsx        state, actions and browser persistence
lib/types.ts         data model
```

## Notes

- Money is in PKR and formatted with Pakistani conventions (Lac / Crore on summary cards).
- Data is stored in `localStorage` under `bgt-business-suite-v1`. Use Settings to download a backup before changing device or clearing the browser.
- Deleting a document reverses its effect on stock, ledgers and cash.
