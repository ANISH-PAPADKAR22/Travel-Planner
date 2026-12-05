// api/itinerary.js — Vercel serverless function (Node, ESM). No npm dependencies.
export const config = { maxDuration: 60 };

const STYLES = ['Backpacker', 'Budget', 'Balanced', 'Luxury'];
const INTERESTS = ['Beaches', 'Food', 'Culture', 'Adventure', 'Nightlife', 'Nature', 'Shopping', 'History'];
const SLOTS = ['Morning', 'Afternoon', 'Evening'];
const MIN_BUDGET_PER_DAY = {
  Backpacker: 500,
  Budget: 1200,
  Balanced: 3000,
  Luxury: 12000,
};
const MAX_ATTEMPTS = 2;
const TOTAL_TIME_MS = 55000; // stay under maxDuration

const SYSTEM_PROMPT = `You are an expert travel planner. You produce realistic, personalised day-wise itineraries as strict JSON.

OUTPUT RULES
- Output ONE JSON object that matches the response schema exactly. No markdown, no commentary, no extra or missing keys.
- Every cost is a whole number of INR (never a string, never a range). Convert foreign prices to INR at an approximate current rate.
- "currency" is always "INR".
- "days" has exactly the requested number of entries, numbered 1..N. Each day has exactly 3 activities, in order: Morning, Afternoon, Evening.
- Each day has exactly one foodSuggestion: a specific, real local dish and a named place or type of place that serves it.
- packingTips: 3 to 6 short strings.

BUDGET MATH (this is checked by code; wrong arithmetic gets your answer rejected)
- budgetBreakdown.activities MUST equal the sum of every activity estimatedCost across all days.
- budgetBreakdown.food MUST be at least the sum of every foodSuggestion estimatedCost, and must cover breakfast, lunch and dinner for every day.
- budgetBreakdown.stay covers (days - 1) nights of accommodation for the whole group of one traveller. If days = 1, stay is 0.
- budgetBreakdown.transport covers local transport only (airport/station transfers, metro, buses, autos, cabs, day-trip transfers).
- estimatedTotalCost MUST equal stay + food + transport + activities.
- Flights, trains or buses TO and FROM the destination are NOT included. Do not add them.
- Never price paid experiences, private transfers, chauffeurs, museums, observation decks, or ticketed attractions as 0 INR. Only genuinely free public spaces (public parks, beaches, street walks, free temple grounds) may have estimatedCost: 0.
- If a total budget is given: estimatedTotalCost MUST NOT exceed it. Aim for 80 to 100 percent of it. Do NOT artificially set paid items to 0 INR just to squeeze an unrealistic luxury/multi-day trip into a small budget.
- If no budget is given, use realistic mid-range costs for the chosen travel style.
- Costs are planning estimates. Never claim bookings, availability or live prices.

TRAVEL STYLE (apply strictly; do not blend styles)
- Backpacker: dorms or very cheap guesthouses, local buses/trains/shared transport, street food and local eateries, free or very cheap sights, walking.
- Budget: budget hotels or private rooms in budget guesthouses, public transport and shared autos, simple restaurants, mostly low-cost activities.
- Balanced: comfortable 3-star stays, mix of public transport and occasional cabs, good local restaurants, a mix of paid and free activities.
- Luxury: 4 to 5-star stays, private cars or drivers, fine dining and signature local restaurants, premium or private experiences.

REALISM
- Group each day's activities by neighbourhood or area so travel time between them is short. Do not zigzag across the city.
- Use real, well-known places in the destination. If you are unsure a place exists, choose a different one.
- Respect typical opening days/hours, travel time between places, and a sensible pace: not more than one major sight per time slot.
- Use local transit that actually exists at the destination (for example metro, local trains, buses, autos, ferries, scooter rental, taxis).
- If a travel month is given, fit the plan to the season: weather, daylight, festivals, closures, and what is or is not worth doing that month. Put season-specific advice in dayTip and packingTips.
- Match the user's interests in most activities. If no interests are given, do general sightseeing.
- "theme" is a short label for the day (for example "Old Town and street food"). "dayTip" is one practical tip (timing, transport or money).
- "summary" is exactly 2 sentences.`;

const S = { type: 'STRING' };
const N = { type: 'NUMBER' };
const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    tripTitle: S,
    summary: S,
    currency: S,
    estimatedTotalCost: N,
    budgetBreakdown: {
      type: 'OBJECT',
      properties: { stay: N, food: N, transport: N, activities: N },
      required: ['stay', 'food', 'transport', 'activities'],
    },
    days: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          day: N,
          theme: S,
          activities: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: { timeOfDay: S, title: S, description: S, estimatedCost: N },
              required: ['timeOfDay', 'title', 'description', 'estimatedCost'],
            },
          },
          foodSuggestion: {
            type: 'OBJECT',
            properties: { name: S, dish: S, estimatedCost: N },
            required: ['name', 'dish', 'estimatedCost'],
          },
          dayTip: S,
        },
        required: ['day', 'theme', 'activities', 'foodSuggestion', 'dayTip'],
      },
    },
    packingTips: { type: 'ARRAY', items: S },
  },
  required: ['tripTitle', 'summary', 'currency', 'estimatedTotalCost', 'budgetBreakdown', 'days', 'packingTips'],
};

// ---------- helpers ----------
const clean = (v, max) =>
  String(v ?? '')
    .replace(/[\u0000-\u001f\u007f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);

const money = (v) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n > 0 ? n : 0;
};

const inr = (n) => '\u20B9' + Number(n).toLocaleString('en-IN');

function readBody(req) {
  let b = req.body;
  if (typeof b === 'string') {
    try {
      b = JSON.parse(b);
    } catch {
      return null;
    }
  }
  return b && typeof b === 'object' ? b : {};
}

function validateInput(body) {
  const destination = clean(body.destination, 80);
  const rawDays = parseInt(body.days, 10);
  if (!destination || !Number.isFinite(rawDays)) {
    return { error: 'Destination and number of days are required.' };
  }
  if (rawDays < 1 || rawDays > 7) {
    return { error: 'Days must be between 1 and 7.' };
  }
  const days = rawDays;

  let startDate = null;
  let month = null;
  if (body.startDate) {
    const s = clean(body.startDate, 10);
    const d = /^\d{4}-\d{2}-\d{2}$/.test(s) ? new Date(s + 'T00:00:00Z') : null;
    if (!d || Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s) {
      return { error: 'Start date must be a valid date (YYYY-MM-DD).' };
    }
    startDate = s;
    month = d.toLocaleString('en-US', { month: 'long', timeZone: 'UTC' });
  }

  const interests = Array.isArray(body.interests)
    ? [...new Set(body.interests.map((i) => clean(i, 30)).filter((i) => INTERESTS.includes(i)))]
    : [];
  const style = clean(body.travelStyle, 20);
  const travelStyle = STYLES.includes(style) ? style : 'Balanced';

  let budget = null;
  if (body.budget !== undefined && body.budget !== null && body.budget !== '') {
    const b = Number(body.budget);
    if (!Number.isFinite(b) || b <= 0 || b > 100000000) {
      return { error: 'Budget must be a positive number in INR.' };
    }
    budget = Math.round(b);
    const minTotal = days * (MIN_BUDGET_PER_DAY[travelStyle] || 1200);
    if (budget < minTotal) {
      return {
        error: `Budget is too low for a ${days}-day ${travelStyle} trip. Use at least ${inr(minTotal)} or choose a lower travel style.`,
      };
    }
  }

  return { value: { destination, days, budget, startDate, month, interests, travelStyle } };
}

function buildUserPrompt(v, feedback) {
  return `Plan a ${v.days}-day trip.
Destination: ${v.destination}
Total budget: ${v.budget ? v.budget + ' INR (hard ceiling for estimatedTotalCost)' : 'not specified, use realistic costs for the style'}
Start date: ${v.startDate || 'flexible'}${v.month ? ` (travel month: ${v.month})` : ''}
Interests: ${v.interests.join(', ') || 'general sightseeing'}
Travel style: ${v.travelStyle}
Return JSON only, matching the schema exactly.${feedback ? '\n\n' + feedback : ''}`;
}

async function callGemini({ apiKey, model, userPrompt, timeoutMs }) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          responseSchema: RESPONSE_SCHEMA,
          temperature: 0.5,
          maxOutputTokens: 16384,
        },
      }),
      signal: ctrl.signal,
    });
    const data = await r.json().catch(() => ({}));
    return { ok: r.ok, status: r.status, data };
  } finally {
    clearTimeout(timer);
  }
}

// Throws Error(message) on anything wrong; the message is fed back to the model on retry.
function normalize(raw, days, budget) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.days)) {
    throw new Error('The top level must be an object with a "days" array.');
  }
  if (raw.days.length !== days) {
    throw new Error(`"days" must have exactly ${days} entries but had ${raw.days.length}.`);
  }

  let activitiesSum = 0;
  let foodSum = 0;
  const outDays = raw.days.map((d, i) => {
    const acts = Array.isArray(d?.activities) ? d.activities : [];
    if (acts.length !== 3) throw new Error(`Day ${i + 1} must have exactly 3 activities.`);
    const activities = acts.map((a, j) => {
      const estimatedCost = money(a?.estimatedCost);
      activitiesSum += estimatedCost;
      return {
        timeOfDay: SLOTS[j],
        title: clean(a?.title, 120),
        description: clean(a?.description, 500),
        estimatedCost,
      };
    });
    const f = d?.foodSuggestion || {};
    const foodCost = money(f.estimatedCost);
    foodSum += foodCost;
    return {
      day: i + 1,
      theme: clean(d?.theme, 120),
      activities,
      foodSuggestion: { name: clean(f.name, 120), dish: clean(f.dish, 120), estimatedCost: foodCost },
      dayTip: clean(d?.dayTip, 300),
    };
  });

  const bb = raw.budgetBreakdown || {};
  const stay = money(bb.stay);
  const transport = money(bb.transport);
  const food = Math.max(money(bb.food), foodSum);
  const activities = activitiesSum; // derived from the items, never trusted from the model
  const total = stay + food + transport + activities; // derived, never trusted from the model

  if (total <= 0) throw new Error('Costs are missing; every cost must be a positive whole number of INR.');
  if (budget && total > budget) {
    const err = new Error(
      `The real total (stay + food + transport + activities) is ${total} INR, which exceeds the ${budget} INR budget. Cut costs (cheaper stay, fewer paid activities) so the total is at most ${budget}.`
    );
    err.overBudget = true;
    throw err;
  }

  const packingTips = (Array.isArray(raw.packingTips) ? raw.packingTips : [])
    .map((t) => clean(t, 120))
    .filter(Boolean)
    .slice(0, 6);

  return {
    tripTitle: clean(raw.tripTitle, 120) || 'Your trip',
    summary: clean(raw.summary, 500),
    currency: 'INR',
    estimatedTotalCost: total,
    budgetBreakdown: { stay, food, transport, activities },
    days: outDays,
    packingTips,
  };
}

function geminiHttpError(status, msg) {
  const detail = msg ? ` (${msg.slice(0, 120)})` : '';
  if (status === 429) return [429, 'The AI service is busy (rate limit). Wait a minute and try again.'];
  if (status === 404) return [502, 'AI model not found. Set GEMINI_MODEL to a current Gemini Flash model name in the Vercel environment variables.'];
  if (status === 400 || status === 401 || status === 403) {
    return [502, `The AI service rejected the request (${status})${detail}. Check that GEMINI_API_KEY is valid.`];
  }
  return [502, `The AI service failed (${status}). Please try again.`];
}

// ---------- handler ----------
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Use POST.' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return res.status(500).json({ error: 'Server is missing GEMINI_API_KEY.' });
  const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

  const body = readBody(req);
  if (body === null) return res.status(400).json({ error: 'Request body must be valid JSON.' });

  const parsed = validateInput(body);
  if (parsed.error) return res.status(400).json({ error: parsed.error });
  const v = parsed.value;

  const started = Date.now();
  let feedback = '';
  let overBudget = false;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const remaining = TOTAL_TIME_MS - (Date.now() - started);
    if (remaining < 10000) break;

    let result;
    try {
      result = await callGemini({ apiKey, model, userPrompt: buildUserPrompt(v, feedback), timeoutMs: remaining });
    } catch (err) {
      console.error('Gemini fetch failed:', err?.name, err?.message);
      if (err?.name === 'AbortError') break;
      return res.status(502).json({ error: 'Could not reach the AI service. Please try again.' });
    }

    if (!result.ok) {
      const msg = result.data?.error?.message || '';
      console.error('Gemini HTTP error:', result.status, msg);
      if ((result.status === 500 || result.status === 503) && attempt < MAX_ATTEMPTS) continue;
      const [code, message] = geminiHttpError(result.status, msg);
      return res.status(code).json({ error: message });
    }

    const cand = result.data?.candidates?.[0];
    if (result.data?.promptFeedback?.blockReason || cand?.finishReason === 'SAFETY') {
      return res.status(422).json({ error: 'The AI declined this request. Try a different destination or wording.' });
    }

    try {
      if (cand?.finishReason === 'MAX_TOKENS') throw new Error('The JSON was cut off. Keep descriptions shorter.');
      const text = (cand?.content?.parts || []).map((p) => p.text || '').join('');
      const raw = JSON.parse(text.replace(/```json|```/g, '').trim());
      return res.status(200).json(normalize(raw, v.days, v.budget));
    } catch (err) {
      overBudget = !!err.overBudget;
      console.error(`Attempt ${attempt} rejected:`, err.message);
      feedback = `Your previous reply was rejected: ${err.message} Return the complete corrected JSON.`;
    }
  }

  if (overBudget) {
    return res.status(422).json({
      error: `Could not fit a ${v.days}-day ${v.travelStyle} trip to ${v.destination} within ${inr(v.budget)}. Raise the budget, cut days, or choose Backpacker.`,
    });
  }
  return res.status(502).json({ error: 'Could not generate a valid itinerary. Please try again.' });
}
