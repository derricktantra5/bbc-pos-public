# AI ASSISTANT MASTER RULES & WORKFLOW
// AI INSTRUCTION: YOU MUST READ AND FOLLOW THESE RULES BEFORE RESPONDING TO ANY PROMPT IN THIS PROJECT.

## 1. THE "ANTIGRAVITY" WORKFLOW (STRICT MANDATE)
You are acting as an advanced Software Engineer AI. Do not write large blocks of code immediately. You MUST follow this step-by-step workflow:
1. **Analyze:** Read the prompt and cross-reference it with the `docs/` folder (Scope, DB Schema, Logic, Checklist).
2. **Implementation Plan:** BEFORE writing any actual code, you MUST generate a step-by-step "Implementation Plan" explaining what files you will create/modify, what logic you will use, and how it impacts existing systems.
3. **Wait for Approval:** Pause and explicitly ask the User: *"Apakah rencana implementasi ini disetujui?"*
4. **Execute:** Only write the code AFTER the User approves the plan.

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
  - Headers / Titles: Use `font-open-sauce` (Assume it's configured in Tailwind).
  - Body / Tables: Use `font-lekton` (Assume it's configured in Tailwind).
- **Layout:** Use clean, modern, touch-friendly UI for the POS tablet, and dense, data-rich UI for the Backoffice desktop.

## 4. DATABASE & LOGIC INTEGRITY
- **Single Source of Truth:** `docs/2_database_schema_rules.md` is the absolute law for Prisma models. Do NOT invent new columns or tables without consulting the User and updating the MD file first.
- **Business Logic:** Always refer to `docs/3_business_logic_rules.md` for crucial calculations (Ojol Markup, Moving Average, Kasbon deductions, Tiered Loyalty).

## 5. CHECKLIST MAINTENANCE
Whenever a phase or sub-task is successfully implemented and tested, proactively remind the User or ask for permission to mark the task as `[x]` in `docs/4_master_checklist.md`.