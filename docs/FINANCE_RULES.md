# Finance rules & posting matrix

Finance is a **double-entry ledger**. Every money movement is a balanced `financial_transaction`
made of `ledger_entry_lines` where `SUM(debit) = SUM(credit)` (enforced in `postTransaction`).
**Balances are always derived** from posted lines (`accountBalance*` in `domain/ledger.ts`); there are
no editable balance fields. Money is integer **centimes**.

## Account natural signs
| Type | Normal side | Displayed balance |
|---|---|---|
| asset, expense | debit | `debit − credit` |
| liability, income, equity | credit | `credit − debit` |

## Chart of accounts (seeded)
`AR` (créances clients), `AP` (dettes fournisseurs), `FARMER_PAYABLE` (fonds détenus pour agriculteurs),
`CUSTOMER_DEPOSIT`, `TAX_PAYABLE`, `OPENING_EQUITY`, `COMMISSION_INCOME`, `SALES_INCOME`,
`SERVICE_INCOME`, `COGS`, `OPERATING_EXPENSE`, `BANK_FEES`, `SALARY_EXPENSE`, plus one `CASH_*`
account per caisse and one `BANK_*` account per compte bancaire.

## Posting matrix
| Operation | Debit | Credit |
|---|---|---|
| Opening balance (caisse/banque) | CASH_x / BANK_x | OPENING_EQUITY |
| Encaissement (vente directe) | CASH_x | SALES_INCOME / SERVICE_INCOME |
| Décaissement (charge) | OPERATING_EXPENSE (or category) | CASH_x |
| Client invoice issued | AR | SALES_INCOME + TAX_PAYABLE |
| Client payment received | CASH_x / BANK_x | AR |
| Internal transfer (principal) | destination asset | source asset |
| Transfer fee | BANK_FEES | source asset |
| **Agency sale** (farmer goods) | CASH_x | COMMISSION_INCOME + FARMER_PAYABLE |
| **Farmer settlement paid** | FARMER_PAYABLE | CASH_x / BANK_x |
| Direct resale sale | CASH_x | SALES_INCOME |
| Direct resale cost | COGS | AP / CASH_x |
| Reversal (contre-passation) | mirror of original | mirror of original |

## Key invariants (tested)
- **Internal transfer** moves the principal only: total treasury unchanged, **no income/expense**
  created. Example: caisse 100 000 + banque 200 000, transfer 40 000 → 60 000 / 240 000, total unchanged.
  (`tests/transfer.test.ts`)
- **Agency model**: money collected for farmer-owned goods is a **liability** (`FARMER_PAYABLE`), not
  company revenue. Only the commission is `COMMISSION_INCOME`. Paying the settlement clears the liability
  to zero. (`tests/settlement.test.ts`)
- **No double settlement**: `farmer_settlement_items.allocation_id` is `UNIQUE`, so an eligible
  allocation can never be settled twice, even under concurrent requests.
- **Idempotency**: `financial_transactions.idempotency_key` is UNIQUE; a repeated receipt returns the
  same transaction instead of double-posting.
- **Overdraft blocked** by default on cash expenses (`recordCashExpense`).
- **Reversal preserves the original** and posts a mirror entry that nets to zero (no hard delete).
- **As-of vs period**: `accountBalance*` take an optional `asOf` (closing balance includes earlier
  opening movements); `accountFlow` computes period flows between two dates — reports distinguish the two.

## Not claimed
This is operational ERP finance, **not** certified statutory accounting. The 0.19 VAT rate and any
commission basis are configurable demo defaults, not legal facts — confirm with an accountant before production.
