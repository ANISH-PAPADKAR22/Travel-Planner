# Project Learnings & Architecture Notes

Key technical takeaways from building and deploying the **Personalized Travel Itinerary Planner** for the FutureSkills Gen AI with Google Cloud hackathon.

## 1. Never Trust LLM Arithmetic Blindly
- **Problem:** LLMs frequently miscalculate sums across nested JSON objects (e.g., individual activity costs not matching the category total or overall trip total).
- **Solution:** Used Gemini's `responseSchema` with `responseMimeType: "application/json"` to guarantee structure, then wrote deterministic server-side reconciliation in `api/itinerary.js` to sum all activity costs and recompute `estimatedTotalCost = stay + food + transport + activities`.

## 2. Enforcing Budget Constraints Deterministically
- **Problem:** Prompt instructions alone ("stay under ₹15,000") can still yield over-budget plans for expensive cities or luxury styles.
- **Solution:** Implemented a two-step server guardrail: if the first response exceeds the user's budget, the backend retries once with explicit feedback on the overrun; if it still cannot fit the budget, it returns `HTTP 422` with a clear explanation instead of silently showing an invalid plan.

## 3. Model Availability & Fallback Configuration
- **Problem:** Hardcoding a preview or overloaded model alias (`gemini-flash-latest`) caused upstream `503` high-demand errors during peak traffic.
- **Solution:** Externalized the model ID into an environment variable (`GEMINI_MODEL=gemini-3.5-flash-lite`) so the active model can be swapped in Vercel Dashboard without modifying or redeploying application code.

## 4. Serverless Environment & Build Hygiene
- **Vercel CLI & `.env` loading:** Local serverless functions under `vercel dev` require clean single-line ASCII/UTF-8 `.env` / `.env.local` files without trailing whitespace or BOM characters.
- **Package Manager Alignment:** Adding `vercel.json` with explicit `npm install` and `npm run build` commands prevented Vercel from defaulting to `yarn` in a `package-lock.json` repository.
- **Zero-Backend Persistence:** Using browser `localStorage` for saved itineraries kept the architecture fast, stateless, and free of database/auth overhead for a 48-hour hackathon build.
