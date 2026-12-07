# BriefReady — Evidence-Grounded Project Brief Auditor

**Team 20Devs** — Mittal Halarnekar (We Code Coders Hackathon)

BriefReady turns messy WhatsApp messages, emails, and client DMs into **evidence-grounded project briefs**, **verified deliverables checklists**, and **prioritised clarification questions** — without hallucinated scope.

---

## 4-Stage Guarded Anti-Hallucination Architecture

```text
Client Text
   │
   ▼
[Stage 1] Isolated Gemini Schema Extraction (gemini-2.5-flash, temp=0.1, <client_request> tags, responseSchema)
   │
   ▼
[Stage 2] Joi Validation + 1 Automatic Corrective Retry (citation: null strictly enforced for Missing items)
   │
   ▼
[Stage 3] Pure-TypeScript Deterministic Verification Engine
   ├─ Two-Pass Quote Matcher (exact + normalized [start, end] offsets)
   ├─ Unverified Confirmed Auto-Downgrade -> Unclear (unverified_quote_flagged)
   ├─ Vague-Term Lexicon Scanner + LLM Merge
   ├─ Confirmed-Only Deliverables Gate + 6 Mandatory "To be confirmed" Fields
   └─ Blocker > High > Medium Question Ranker + Jaccard Deduplicator (<= 7 Cap)
   │
   └── (On missing key, timeout, API failure, or schema failure) ──▶ [Stage 4] Degraded Fallback Mode
```

1. **Stage 1 — Isolated AI Extraction:** Wraps untrusted client text inside `<client_request>` tags with `temperature: 0.1` and strict `responseSchema` (`gemini-2.5-flash`).
2. **Stage 2 — Validation & Corrective Retry:** Validates input bounds (`20–8,000` chars) and LLM JSON output via Joi, issuing one automatic corrective retry on schema errors.
3. **Stage 3 — Deterministic Verification Engine:** Re-verifies every quote against the raw text before anything reaches the UI.
4. **Stage 4 — Degraded Fallback Mode:** If Gemini is unavailable, times out, or lacks an API key, BriefReady runs the deterministic vague-term scanner, locks all 6 brief fields to `"To be confirmed"`, keeps deliverables empty, and outputs 5–7 prioritized discovery questions.

---

## The Three Named Improvements

1. **#1 — Deterministic Quote Verification & Bidirectional Source-Highlight Sync:**  
   Two-pass index-preserving quote matcher recovers exact `[start, end]` character offsets (even across smart quotes, dashes, NBSP, extra spaces, and case changes). Any `Confirmed` claim lacking a verbatim match is automatically downgraded to `Unclear` (`unverified_quote_flagged`). Clicking a requirement or vague term highlights and scrolls to the exact phrase in the read-only Left Pane, and clicking a highlighted phrase selects the matching card in the Right Pane.
2. **#2 — Confirmed-Only Deliverables Lock & Clarification Loop (`+ Add Client Reply`):**  
   Only `Confirmed && verified` deliverables/features enter the deliverables checklist; unresolved dimensions among the 6 mandatory brief fields (`Deliverables & Pages`, `Core Features`, `Content & Assets`, `Target Deadline`, `Constraints & Budget`, `Definition of Done`) remain `"To be confirmed"`. Freelancers can edit inline and append client replies via `+ Add Client Reply` (`POST /api/review/clarify`), promoting answered fields with `Updated` badges while preserving manual edits.
3. **#3 — Vague-Term Lexicon Backstop & Channel-Ready Questions (`<= 7` Cap):**  
   A version-controlled regex lexicon (`backend/src/data/vagueTermsLexicon.json`) flags subjective triggers (`modern`, `simple`, `clean`, `ASAP`, `quickly`, `user-friendly`, `basic`, `scalable`, `affordable`, `soon`, `professional`, `nice`, plus high-signal variants), merges with grounded AI flags, ranks questions strictly (`Blocker > High > Medium`), deduplicates via Jaccard similarity, caps at 7 questions, and exports cleanly for **WhatsApp** or **Email**.

---

## Privacy & Security Guarantees

* **Stateless by Default:** Zero database clients, zero filesystem persistence of pasted requests or generated briefs, and zero server logs containing raw client text (only anonymized latency/count telemetry is logged).
* **Server-Side API Key Proxy:** `GEMINI_API_KEY` stays strictly on the backend (`backend/`), never bundled into `frontend/`.
* **API Guardrails:** Joi length validation (`20–8,000` chars), `32kb` JSON payload limit (`413` on overflow), `express-rate-limit` (`429`), multi-origin CORS normalization, and security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `X-Powered-By` disabled).
* **Client-Side PII Warning:** Non-blocking regex scanner alerts on pasted email addresses or phone numbers and offers one-click `[REDACTED_EMAIL]` / `[REDACTED_PHONE]` masking before submission.

---

## Local Development & Verification

### Setup
```bash
npm ci
cp .env.example .env
# Add your GEMINI_API_KEY in .env (or leave empty to test Degraded Fallback Mode)
```

### Run Locally
```bash
# Terminal 1 — Backend API (http://localhost:4000)
npm run dev:backend

# Terminal 2 — Frontend Vite Dev Server (http://localhost:5173)
npm run dev:frontend
```

### Typecheck, Build & Test
```bash
npm run typecheck
npm run build
npm test
npm run verify:live -- http://127.0.0.1:4000
```

* **Backend test suite (`backend/tests/`):** Quote matcher, deterministic verification engine & hallucination auto-downgrade, Stage 4 degraded fallback, Supertest API + privacy log checks, and 15 adversarial/security edge-case tests.
* **Frontend test suite (`frontend/tests/`):** Segment highlight builder, PII detector/redactor, API client URL normalization/error handling, Plain/Markdown & WhatsApp/Email formatters, React Testing Library split-pane workflows, keyboard tab navigation, `Escape` modal dismissal, and manual-edit preservation during clarification.
* **Live verification script ([scripts/verifyLiveDeployment.mjs](scripts/verifyLiveDeployment.mjs)):** Runs 5 live HTTP checks (`/api/health`, Café sample audit, `"To be confirmed"` lock check, `/api/review/clarify`, and 10-char 400 validation) against any local or deployed Render API URL.

---

## Deployment Guide (Render + Vercel)

### Backend on Render (`render.yaml`)
* **Build Command:** `npm ci --include=dev && npm run build -w @briefready/shared && npm run build -w @briefready/backend`
* **Start Command:** `node backend/dist/server.js`
* **Health Check Path:** `/api/health`
* **Required Render Environment Variables:**
  * `GEMINI_API_KEY`: Your Google Gemini API key
  * `CORS_ORIGIN`: Your deployed Vercel origin (e.g., `https://briefready.vercel.app`)

### Frontend on Vercel (`vercel.json`)
* **Install Command:** `npm ci --include=dev`
* **Build Command:** `npm run build -w @briefready/shared && npm run build -w @briefready/frontend`
* **Output Directory:** `frontend/dist`
* **Required Vercel Environment Variable:**
  * `VITE_API_BASE_URL`: Your deployed Render backend URL (e.g., `https://briefready-api.onrender.com`)

---

## Known Limitations

* **English-Focused Lexicon:** The deterministic vague-term lexicon matches English terms and phrases.
* **Stateless Session State:** Refreshing the browser clears the current workspace because client text is intentionally not stored in a database or local persistence layer.
* **Degraded Mode Scope:** When the Gemini API is unavailable or unconfigured, Stage 4 still flags vague terms and generates discovery questions, but cannot semantically promote deliverables—leaving all 6 fields locked as `"To be confirmed"`.
* **Free-Tier Cold Starts:** Render free-tier instances sleep after inactivity, which can cause a cold-start delay on the first request.

---

## Third-Party Libraries, APIs & AI Assistance Disclosure

* **Frontend:** React, TypeScript, Vite, Tailwind CSS (`@tailwindcss/vite`), Lucide Icons (`lucide-react`).
* **Backend:** Express, CORS, `dotenv`, Joi, `express-rate-limit`, `@google/genai` (using `gemini-2.5-flash` via Google Gemini API).
* **Testing:** Vitest, Supertest, `jsdom`, `@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom`.
* **AI Assistance Disclosure:** AI coding and architecture assistance was used during development alongside human review, deterministic verification design, and automated Vitest/Supertest validation.
