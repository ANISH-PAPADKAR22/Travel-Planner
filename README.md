# Personalized Travel Itinerary Planner

An AI-powered full-stack travel planner built with **React (Vite)**, **Vercel Serverless Functions**, and the **Google Gemini API** (`gemini-3.5-flash-lite`). It generates structured day-by-day local itineraries with realistic INR budget breakdowns, enforces budget constraints server-side, and lets users save trips locally in their browser.

**Live Demo:** [https://travlerplanner.vercel.app](https://travlerplanner.vercel.app)

> **Architecture Note:** Built with Vercel Serverless Functions and Google Gemini to align with the Google Cloud Gen AI track, using zero-auth browser `localStorage` instead of an external database to keep persistence lightweight and fast.

---

## Key Features

- **Structured Day-by-Day Itineraries:** Generates Morning, Afternoon, and Evening activities, daily local food picks with dish and venue suggestions, practical travel tips, and seasonal packing checklists tailored to destination, duration (1–7 days), interests, and travel style (`Budget`, `Balanced`, `Luxury`).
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

       git clone https://github.com/ANISH-PAPADKAR22/Travel-Planner.git
       cd Travel-Planner

2. **Install dependencies:**

       npm install

3. **Configure environment variables:**
   Create a `.env.local` file in the project root:

       GEMINI_API_KEY=your_google_ai_studio_api_key
       GEMINI_MODEL=gemini-3.5-flash-lite

4. **Start the local full-stack dev server:**

       npx vercel dev

   Open `http://localhost:3000` in your browser.
---

## Known Limitations & Budget Scope

- **Planning Estimates Only:** Stay and Local Transit are trip-level LLM estimates (not live booking rates), while Activities and Featured Meals are itemized per day and deterministically summed server-side.
- **Target Utilization:** The 80–100% budget utilization guideline is prompt-enforced; hard validation rejects trips below per-style daily minimums (HTTP 400) or over the user's total budget ceiling (HTTP 422).
- **Local-Only Persistence:** Saved itineraries are stored in browser localStorage and are tied to the current device/browser.