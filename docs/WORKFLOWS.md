# Workflows & state machines

## Farmer lifecycle
`prospect → inscription → etude → actif → (suspendu | inactif) → archive`. A farmer links to farms,
contracts, projects, visits, offers, production and settlements, surfaced on the **farmer dossier**
(`/farmers/:id`, server endpoint `/api/farmer-dossier/:id`, owner-scoped + identity redaction).

## Request → operation conversion
`service_requests`: `nouvelle → affectee → traitement → acceptee/refusee → resolue → annulee`.
A request is assigned to a department/employee and can be converted to a visit/study/quote/project.

## Contract lifecycle
`brouillon → en_validation → approuve → attente_signature → signe → actif → (termine | renouvele |
resilie | archive)`. Signed contracts freeze a text snapshot (`signed_snapshot`) — the original signed
version is never overwritten; amendments attach separately. A demo signature image/acknowledgement is
**not** a legally certified electronic signature.

## Project & tasks
Project: `planifie → en_cours → (en_retard | suspendu) → en_validation → termine/annule/archive`.
Tasks: `a_faire → en_cours → en_attente → bloquee → en_verification → terminee/annulee`; task weights
drive project progress.

## Commercial — agency matching (spec scenario)
A customer demand can be fulfilled by **multiple farmers** via `farmer_allocations` (quantities confirmed
and reserved). On payment, the **agency** posting recognises commission income + a farmer payable (not
gross revenue). A **farmer settlement** aggregates the farmer's confirmed, unsettled allocations, computes
commission and net, and — once approved and paid — moves `FARMER_PAYABLE → cash/bank`. The same allocation
can never be settled twice. **Direct resale** instead recognises sales income and COGS separately.

## Treasury
Caisse: opening balance (posted), encaissement, décaissement (overdraft blocked), transfert interne
(treasury-neutral), clôture. Bank: book balance (derived) distinguished from recorded statement balance.
Internal transfers create balanced linked entries in one transaction with an idempotency key.

## Settlement example (agency, 8% commission)
Customer pays 5 000 000 c for farmer goods → debit CASH 5 000 000, credit COMMISSION_INCOME 400 000,
credit FARMER_PAYABLE 4 600 000. Settlement paid → debit FARMER_PAYABLE 4 600 000, credit CASH 4 600 000.
Net effect on company P&L: +400 000 commission income only. FARMER_PAYABLE returns to 0.
