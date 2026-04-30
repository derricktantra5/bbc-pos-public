# BBC Integrated Ecosystem (Micro-ERP)

**Big Brew Coffee** — Full-stack POS + Inventory + HR + Finance system.

## Stack
- **Frontend:** Next.js 14 App Router, Tailwind CSS, Lucide Icons
- **Backend:** Next.js API Routes, Prisma ORM
- **Database:** MySQL (Hostinger VPS)
- **Mobile:** Capacitor (Android APK), PWA
- **External:** Moka POS sync, OpenClaw WA bot, Fonnte WA sender

## 3 Device Targets

| Route Group | Target | Users |
|---|---|---|
| `(backoffice)/` | Desktop Browser | Owner, Manager, Finance |
| `(pos)/` | Tablet Android (Capacitor) | Cashier (landscape) |
| `(mobile)/` | Employee Phone (PWA) | Barista (portrait) |

## Quick Start
```bash
npm install
npm run dev          # http://localhost:3000
npx prisma studio    # DB browser
```

## Deploy (VPS)
```bash
ssh bbc-vps
cd /var/www/bbc-pos
git pull origin polish
npm run build
pm2 restart bbc-pos
```

## Key Docs
- `CLAUDE.md` — Project conventions & rules
- `AGENTS.md` — WA bot API reference
- `docs/` — Architecture & schema docs
