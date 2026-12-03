Markdown
# Personalized Travel Itinerary Planner

An AI-powered full-stack travel planner built with **React (Vite)**, **Vercel Serverless Functions**, and the **Google Gemini API** (`gemini-3.5-flash-lite`). It generates structured day-by-day local itineraries with realistic INR budget breakdowns, enforces budget constraints server-side, and lets users save trips locally in their browser.

**Live Demo:** [https://travlerplanner.vercel.app](https://travlerplanner.vercel.app)  
**Repository:** [https://github.com/ANISH-PAPADKAR22/Travel-Planner](https://github.com/ANISH-PAPADKAR22/Travel-Planner)

---

## Key Features

- **Structured Day-by-Day Itineraries:** Generates Morning, Afternoon, and Evening activities, daily local food picks with dish and venue suggestions, practical travel tips, and seasonal packing checklists tailored to destination, duration (1â€“7 days), interests, and travel style (`Budget`, `Balanced`, `Luxury`).
- **Strict JSON Schema & INR Math Reconciliation:** Uses Gemini's `responseSchema` in JSON mode and recomputes `activities` and `estimatedTotalCost` server-side from line items so totals always reconcile accurately.
- **Budget Guardrails (`HTTP 422`):** Automatically retries once if a generated plan exceeds the user's local budget and returns a clear warning when a budget is unrealistic for the requested destination and duration.
- **Zero-Auth Local Persistence:** Save, reopen, delete, and copy full itineraries to the clipboard using browser `localStorage`.

---

## Tech Stack

- **Frontend:** React, Vite, Plain CSS (`src/App.jsx`, `src/App.css`)
- **Backend:** Vercel Serverless Function (`api/itinerary.js` using native Node `fetch`)
- **AI Model:** Google Gemini API (`gemini-3.5-flash-lite`)

---

## Screenshots

### 1. Trip Planner Input Form
![Trip Planner Form](Screenshots/First.png)

### 2. INR Budget Breakdown & Day 1 Itinerary
![Budget Breakdown and Day 1](Screenshots/Second.png)

### 3. Day 2 Activities & Local Food Pick
![Day 2 Itinerary](Screenshots/Third.png)

### 4. Day 3 Itinerary & Packing Tips
![Day 3 and Packing Tips](Screenshots/Fourth.png)

---

## Local Setup & Running

1. **Clone the repository:**
   ```bash
   git clone [https://github.com/ANISH-PAPADKAR22/Travel-Planner.git](https://github.com/ANISH-PAPADKAR22/Travel-Planner.git)
   cd Travel-Planner
Install dependencies:

Bash
npm install
Configure environment variables:
Create a .env.local file in the project root:

Code snippet
GEMINI_API_KEY=your_google_ai_studio_api_key
GEMINI_MODEL=gemini-3.5-flash-lite
Start the local full-stack dev server:

Bash
npx vercel dev
Open http://localhost:3000 in your browser.


---

### 3. Separate `LEARNINGS.md` (Copy-Paste Ready)

Save this as **`LEARNINGS.md`** in `D:\HACKATHON + PROJECTS\PROJECTS\Travel Planner\LEARNINGS.md`:

```markdown
# Project Learnings & Architecture Notes

Key technical takeaways from building and deploying the **Personalized Travel Itinerary Planner** for the FutureSkills Gen AI with Google Cloud hackathon.

## 1. Never Trust LLM Arithmetic Blindly
- **Problem:** LLMs frequently miscalculate sums across nested JSON objects (e.g., individual activity costs not matching the category total or overall trip total).
- **Solution:** Used Gemini's `responseSchema` with `responseMimeType: "application/json"` to guarantee structure, then wrote deterministic server-side reconciliation in `api/itinerary.js` to sum all activity costs and recompute `estimatedTotalCost = stay + food + transport + activities`.

## 2. Enforcing Budget Constraints Deterministically
- **Problem:** Prompt instructions alone ("stay under â‚¹15,000") can still yield over-budget plans for expensive cities or luxury styles.
- **Solution:** Implemented a two-step server guardrail: if the first response exceeds the user's budget, the backend retries once with explicit feedback on the overrun; if it still cannot fit the budget, it returns `HTTP 422` with a clear explanation instead of silently showing an invalid plan.

## 3. Model Availability & Fallback Configuration
- **Problem:** Hardcoding a preview or overloaded model alias (`gemini-flash-latest`) caused upstream `503` high-demand errors during peak traffic.
- **Solution:** Externalized the model ID into an environment variable (`GEMINI_MODEL=gemini-3.5-flash-lite`) so the active model can be swapped in Vercel Dashboard without modifying or redeploying application code.

## 4. Serverless Environment & Build Hygiene
- **Vercel CLI & `.env` loading:** Local serverless functions under `vercel dev` require clean single-line ASCII/UTF-8 `.env` / `.env.local` files without trailing whitespace or BOM characters.
- **Package Manager Alignment:** Adding `vercel.json` with explicit `npm install` and `npm run build` commands prevented Vercel from defaulting to `yarn` in a `package-lock.json` repository.
- **Zero-Backend Persistence:** Using browser `localStorage` for saved itineraries kept the architecture fast, stateless, and free of database/auth overhead for a 48-hour hackathon build.
