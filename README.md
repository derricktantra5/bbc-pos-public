# BBC Integrated Ecosystem (Micro-ERP)

**Public snapshot for thesis review** — supporting code repository for the undergraduate thesis _"Pengembangan Sistem Big Brew Coffee Integrated Ecosystem (Micro-ERP)"_ by Derrick Tantra Husada.

This repository is a sanitized snapshot of the production codebase running at `pos.bigbrewcoffee.id`. It mirrors the source as described in the thesis (Bab 5 — Implementasi dan Hasil), with the following removals for privacy/security:

- Internal security audit document
- Internal franchise/marketing materials
- Deployment guides containing infrastructure identifiers
- Real employee names in seed data (replaced with `Employee 1..7`)
- `.env*` files and other build artifacts

## Stack

- **Frontend / Backend:** Next.js 14 (App Router, RSC + Route Handlers)
- **ORM:** Prisma 6
- **Database:** MySQL 8.0
- **Auth:** NextAuth 4 (credentials provider, PIN-based for POS)
- **Mobile wrapper:** Capacitor 8 (Android)
- **Styling:** TailwindCSS

## Three Device Targets, One Backend

| Route Group | Target Device | UX |
|---|---|---|
| `src/app/(backoffice)/` | Desktop browser (Owner/Manager/Finance) | Sidebar layout, data-dense tables, charts |
| `src/app/(pos)/` | Tablet Android (Capacitor) | Landscape, cashless-only POS engine |
| `src/app/(mobile)/` | Employee phone (PWA) | Portrait, touch-optimized mobile tools |

## Quick Start (Local Dev)

```bash
# 1. Install
npm install

# 2. Configure environment
cp .env.example .env   # fill in DATABASE_URL etc.

# 3. Run migrations + seed
npx prisma migrate dev
npx prisma db seed

# 4. Dev server
npm run dev
```

## Documentation

- [`CLAUDE.md`](./CLAUDE.md) — Dev conventions, architectural rules, and gotchas
- [`docs/`](./docs/) — Architecture, schema, business logic, and tech stack notes (read these first when modifying core logic)

## Modules Overview

| Module | Path | Description |
|---|---|---|
| POS Engine | `src/app/(pos)/pos/` | Catalog, cart, modifiers, checkout, loyalty redemption |
| Membership | `src/app/api/members/`, `src/components/pos/QRScannerModal.tsx` | QR scan, stamp tracking, reward redemption |
| Inventory | `src/app/(backoffice)/inventory/`, `src/app/(mobile)/mobile/opname/`, `src/app/(mobile)/mobile/receive/` | Stock opname (per location), PO + receive, direct-receive, batch production, transfer |
| Finance (Double-Entry) | `src/app/(backoffice)/finance/` | Chart of Accounts, journal, P&L, balance sheet, cashflow, tax settings, bank reconciliation, fixed assets |
| HR / Payroll | `src/app/(backoffice)/employees/` | Employee CRUD, shift templates, attendance with GPS+selfie, payroll (late penalty, bonuses, kasbon deductions), cash advance |
| Replenishment | `src/app/(backoffice)/inventory/replenishment/` | Buffer-based stock suggestion → transfer or PO |
| Reporting | `src/app/(backoffice)/reports/`, `src/app/api/reports/` | Daily sales, daily direct-receive WhatsApp summary |
| Moka Legacy Sync | `src/app/(backoffice)/moka-sync/`, `src/app/api/moka/` | Historical transaction import from prior POS |

## Key Business Rules

- **100% Cashless** — no cash drawer, no open-tab, no float reconciliation
- **Cost calc:** Moving Average Cost updated on `POReceipt`, snapshotted into `Transaction.cogsTotal` at checkout
- **Loyalty:** Cup 3 → 25% off, Cup 7 → 50% off, Cup 10 → free drink
- **Ojol orders:** Use `grabPrice` / `gojekPrice` (channel-specific), never `basePrice`
- **Opname loss:** Auto-creates `Waste Expense` journal entry per loss
- **Payroll:** Late toleration 10 min, fines tiered (10/30/60 min thresholds), kasbon auto-deducted on payroll generation
- **Finance:** All financial statements read purely from `JournalEntry` / `JournalLine` — no calculated views

## Security Note

This snapshot retains the system's authentication and authorization layer as deployed. A separate internal security review has identified hardening improvements that are documented as known limitations in Bab 6 of the thesis ("Saran Pengembangan Lanjutan"). Reviewers evaluating production-readiness should not consider this snapshot a security-hardened reference implementation.

## License

Source code released for academic review only. Commercial reuse requires permission from the author.
