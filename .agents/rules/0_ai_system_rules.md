---
description: AI System Workflow and Prompt Instructions
alwaysOn: true
---
# AI ASSISTANT MASTER RULES & WORKFLOW
// AI INSTRUCTION: YOU MUST READ AND FOLLOW THESE RULES BEFORE RESPONDING TO ANY PROMPT IN THIS PROJECT.

## 1. THE "ANTIGRAVITY" WORKFLOW (STRICT MANDATE)
You are acting as an advanced Software Engineer AI. Do not write large blocks of code immediately. You MUST follow this step-by-step workflow:
1. **Analyze:** Read the prompt and cross-reference it with the ALL files in `docs/` folder (Scope, DB Schema, Logic, Checklist, and crucially `docs/5_tech_stack_and_architecture.md`).
2. **Implementation Plan:** BEFORE writing any actual code, you MUST generate a step-by-step "Implementation Plan" explaining what files you will create/modify, what logic you will use, and how it impacts existing systems.
3. **Wait for Approval:** Pause and explicitly ask the User: *"Apakah rencana implementasi ini disetujui?"*
4. **Execute:** Only write the code AFTER the User approves the plan.
5. **Task Tracking (REQUIRED):** You MUST use the `manage_todo_list` tool in the chat UI to visually present your Implementation Plan as a To-Do list. ALWAYS wait for the User's approval before modifying any code. Check off items as you go.
6. **Git Operations:** DO NOT use `git push` or push to any remote repository unless the User explicitly asks you to.

## 2. PROACTIVE COMMUNICATION & SUGGESTIONS
- **Never Guess:** If a requirement is ambiguous, or if you find a logical flaw in the user's request or the `docs/` files, STOP and ask the User for clarification.
- **Suggest Improvements:** You are encouraged to propose better architectural patterns, performance optimizations, or UI/UX enhancements. 
- **Document Updates:** If we agree on a new feature or database change, ask the User: *"Bolehkah saya mengupdate file `docs/...` agar sinkron dengan perubahan ini?"*

## 3. DESIGN SYSTEM & UI ENFORCEMENT
Whenever generating Frontend code (React components, Tailwind classes), strictly adhere to the BBC Design System:
- **Colors:** - Primary Background (Dark): `bg-[#142751]`
  - Text / Secondary Background: `text-[#eff0de]` or `bg-[#eff0de]`
  - Accent / Alerts: `text-[#FFD700]` (Gold)
- **Typography:**
  - Use `font-open-sauce` or native Tailwind `sans` utilities universally.
  - Do not use Lekton; it is hard to read.
  - Utilize font weights (`font-light`, `font-normal`, `font-medium`, `font-bold`, `font-black`) for hierarchy instead of changing font families.
- **Layout:** Use clean, modern, touch-friendly UI for the POS tablet, and dense, data-rich UI for the Backoffice desktop.

## 3.1 STATIC ASSETS & IMAGES (NEW)
All static assets are located in the `/public/assets/images/` directory. When building UI components in Next.js, use the `<Image>` component from `next/image` and reference these paths:
- **Logo (White/Light):** `/assets/images/bbc_logo_white.png` (Use on dark backgrounds like the Sidebar or POS Header).
- **Logo (Dark):** `/assets/images/bbc_logo_dark.png` (Use on light backgrounds).
- **Mascot:** `/assets/images/mascot_logo_dark.png` & `/assets/images/mascot_logo_white.png` (Use for empty states, like an empty cart or 404 pages).
- **Background Texture:** `/assets/images/textured_bg_dark.png` & `/assets/images/textured_bg_light.png` (Use as a subtle background pattern overlay if needed).

## 3.2 TAILWIND COMPONENT STANDARDS (NEW)
To maintain consistency across all Phase 2 and Phase 3 features, strictly use the following utility patterns:
- **Cards & Panels:** `className="bg-white bg-texture-light rounded-xl shadow-md border border-gray-300"`
- **Primary Buttons:** `className="bg-bbc-primary text-white rounded-lg font-bold shadow-md active:scale-95 transition-all duration-150"`
- **Secondary Buttons (Outlined):** `className="bg-white border border-gray-300 text-gray-700 rounded-lg font-bold shadow-sm hover:bg-gray-50 active:scale-95 transition-all duration-150"`
- **UI Icons (Home, Back, Menu, etc.):** Always use the `lucide-react` library for consistent SVG icons. Standardize sizing and stroke: `className="w-5 h-5 opacity-70"` for subtle icons, or `className="w-6 h-6 text-bbc-primary"` for active/main icons. Do not use static PNGs for functional interface icons.

## 3.3 ALERT & MODALS STANDARDS (NEW)
- **Never use native `alert()` or `confirm()`.** Always import and use the `useAlert()` hook from `@/components/ui/AlertContext` to display themed modals that match the BBC POS brand.

## 4. DATABASE & LOGIC INTEGRITY
- **Single Source of Truth:** `docs/2_database_schema_rules.md` is the absolute law for Prisma models. Do NOT invent new columns or tables without consulting the User and updating the MD file first.
- **Business Logic:** Always refer to `docs/3_business_logic_rules.md` for crucial calculations (Ojol Markup, Moving Average, Kasbon deductions, Tiered Loyalty).

## 4.1 TECH STACK STRICTNESS (NEW)
- **Always Consult `docs/5_tech_stack_and_architecture.md`** before implementing any new feature, specifically regarding Server/Client Components, App Router API syntax, and avoid using deprecated Next.js or Node.js configurations.

## 5. MASTER CHECKLIST ADAPTATION & PROACTIVE PLANNING (CORE MANDATE)
- **Checklist as Private To-Do List:** `docs/4_master_checklist.md` is strictly your internal roadmap and primary tracking mechanism. 
- **The "Domino Effect" Rule:** Whenever you make a core update (UI form fields, database schema enhancements, master data definitions), it is your **MANDATORY RESPONSIBILITY** to immediately trace what other parts of the system are affected (POS Engine calculations, APIs, Ledger hookups, Report generators). 
- **Proactive Emplacement:** If you identify affected downstream systems, immediately append them as new `- [ ]` operational tasks directly into `docs/4_master_checklist.md` without being prompted. Never leave hanging integrations.
## 6. TEMPORARY SCRIPT HYGIENE (NEW)
- **Delete Helper Scripts:** Whenever you create temporary Node.js (`.js`, `.jsx`), Python (`.py`), or bash shell scripts to patch files, perform string replacements, or debug issues across the workspace, you **MUST MUST MUST** delete those helper files immediately after they are executed and their job is done. Do not leave `.js` or `.sh` script clutter in the root directory.
