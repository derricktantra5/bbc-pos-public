---
description: Tech Stack Rules, Next.js App Router, Tailwind
glob: "**/*.{ts,tsx}"
---
# TECH STACK & ARCHITECTURE RULES
// AI INSTRUCTION: Use this document to strictly align with the project's versions, frameworks, and syntax conventions. This ensures no outdated or deprecated code is used.

## 1. RUNTIME & ENVIRONMENT
- **Node.js**: Minimum `v18.17.0` (LTS) or `v20.x`.
- **Package Manager**: `npm`.
- **Warning**: Always avoid APIs or Node modules that span across different major versions seamlessly unless strictly tested.

## 2. CORE FRAMEWORK (Next.js 14+ App Router)
- **Paradigm**: Strictly use the **App Router** (`src/app`). DO NOT use the legacy Pages Router (`src/pages`).
- **Server vs Client Components**:
  - Components are Server Components by default.
  - Prefix with `"use client";` at the top of the file ONLY if the component uses hooks (`useState`, `useEffect`, `useContext`), event listeners (`onClick`), or browser APIs.
- **Route Handlers (API)**:
  - APIs belong in `src/app/api/.../route.ts`.
  - Use `export async function GET(request: Request)`, `POST(request: Request)`, etc.
  - **DEPRECATED**: Do NOT use `export const config = { api: { bodyParser: false } }`. This is a Pages Router convention. For App Router, handle raw bodies using `request.formData()`, `request.json()`, or `request.body`.
- **Images**:
  - Whenever possible, use `<Image />` from `next/image` for static and optimized assets.
  - When rendering dynamic user-uploaded images via raw preview URLs, standard `<img>` can be used conditionally to avoid complex `next.config.mjs` remote pattern issues during quick iterations, but be aware of the LCP console warnings.

## 3. STYLING & UI
- **Tailwind CSS**: Primary styling engine. Utilize defined `tailwind.config.ts` colors and design system variables (e.g., `bg-bbc-primary`).
- **Icons**: Strictly use `lucide-react`. DO NOT install external icon fonts or other React icon libraries like `react-icons` to minimize bundle size and maintain visual consistency.
- **Form Controls**: Use controlled components where State manages the inputs.

## 4. ORM & DATABASE
- **Platform**: Prisma ORM, MySQL 8.0.
- **Client Initialization**: Always use the singleton Prisma client instance exported from `src/lib/prisma.ts` to prevent "Too many connections" errors during Hot Module Replacement (HMR) in Next.js development mode.

## 5. CAPACITOR (For Mobile / Tablet App)
- **Web App First**: The app is built as a responsive Web PWA first.
- **Capacitor Sync**: Avoid importing Capacitor core plugins (`@capacitor/core`) directly into Server Components. Dynamic imports or client-side checks (`if (typeof window !== 'undefined')`) are required when executing device-specific logic (like Bluetooth thermal printing).

## 6. PROJECT FOLDER STRUCTURE
```text
src/
  app/
    (backoffice)/      # Route Group for Desktop Backoffice (uses layout.tsx with Sidebar)
    (pos)/             # Route Group for POS Tablet (no sidebar, maximized viewport)
    api/               # Next.js Route Handlers (REST-like endpoints)
  components/          # Reusable UI components (Modals, Buttons, Cards)
  lib/                 # Utility functions, Prisma singleton
public/
  assets/              # Static assets, local storage for uploaded images
```