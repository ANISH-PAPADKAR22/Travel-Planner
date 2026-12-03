import { useState, useEffect } from 'react';
import './App.css';

const INTEREST_OPTIONS = [
  'Beaches',
  'Food',
  'Culture',
  'Adventure',
  'Nightlife',
  'Nature',
  'Shopping',
  'History',
];

const STYLE_OPTIONS = ['Budget', 'Balanced', 'Luxury', 'Backpacker'];
const STORAGE_KEY = 'saved_travel_itineraries_v1';

const formatINR = (amount) => {
  const num = Number(amount);
  if (!Number.isFinite(num)) return '\u20B90';
  return '\u20B9' + Math.round(num).toLocaleString('en-IN');
};

export default function App() {
  const [destination, setDestination] = useState('');
  const [days, setDays] = useState(3);
  const [budget, setBudget] = useState('');
  const [startDate, setStartDate] = useState('');
  const [interests, setInterests] = useState(['Food', 'Culture']);
  const [travelStyle, setTravelStyle] = useState('Balanced');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [itinerary, setItinerary] = useState(null);
  const [copied, setCopied] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  const [savedTrips, setSavedTrips] = useState(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(savedTrips));
    } catch {
      // Ignore storage quota errors
    }
  }, [savedTrips]);

  const toggleInterest = (item) => {
    setInterests((prev) =>
      prev.includes(item) ? prev.filter((i) => i !== item) : [...prev, item]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setCopied(false);
    setSavedSuccess(false);

    if (!destination.trim()) {
      setError('Please enter a destination.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/itinerary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          destination: destination.trim(),
          days: Number(days),
          budget: budget === '' ? null : Number(budget),
          startDate: startDate || null,
          interests,
          travelStyle,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || `Request failed (${res.status}). Please try again.`);
        return;
      }

      setItinerary(data);
    } catch {
      setError('Network error. Make sure the server is running and try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveTrip = () => {
    if (!itinerary) return;
    const entry = {
      id: Date.now(),
      savedAt: new Date().toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }),
      meta: { destination: destination.trim() || itinerary.tripTitle, days, travelStyle },
      data: itinerary,
    };
    setSavedTrips((prev) => [entry, ...prev].slice(0, 15));
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 2500);
  };

  const handleDeleteTrip = (id) => {
    setSavedTrips((prev) => prev.filter((t) => t.id !== id));
  };

  const handleCopyText = async () => {
    if (!itinerary) return;
    const bb = itinerary.budgetBreakdown || {};
    const lines = [
      `${itinerary.tripTitle || 'Travel Itinerary'}`,
      `${itinerary.summary || ''}`,
      '',
      `Estimated Local Total: ${formatINR(itinerary.estimatedTotalCost)} (Excludes flights/long-distance travel)`,
      `Breakdown -> Stay: ${formatINR(bb.stay)} | Food: ${formatINR(bb.food)} | Transport: ${formatINR(bb.transport)} | Activities: ${formatINR(bb.activities)}`,
      '',
      ...(Array.isArray(itinerary.days)
        ? itinerary.days.flatMap((d) => [
            `--- Day ${d.day}: ${d.theme || ''} ---`,
            ...(Array.isArray(d.activities)
              ? d.activities.map(
                  (a) =>
                    `[${a.timeOfDay}] ${a.title} (${formatINR(a.estimatedCost)}): ${a.description}`
                )
              : []),
            d.foodSuggestion
              ? `Food Suggestion: ${d.foodSuggestion.dish} at ${d.foodSuggestion.name} (${formatINR(d.foodSuggestion.estimatedCost)})`
              : '',
            d.dayTip ? `Tip: ${d.dayTip}` : '',
            '',
          ])
        : []),
      Array.isArray(itinerary.packingTips) && itinerary.packingTips.length > 0
        ? `Packing Tips:\n${itinerary.packingTips.map((t) => `- ${t}`).join('\n')}`
        : '',
    ];

    try {
      await navigator.clipboard.writeText(lines.filter((l) => l !== null).join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setError('Could not copy to clipboard.');
    }
  };

  const breakdown = itinerary?.budgetBreakdown || {};

  return (
    <div className="app-shell">
      <header className="hero-header">
        <div className="container">
          <h1>Personalized Travel Itinerary Planner</h1>
          <p>Day-by-day local itineraries and realistic INR budgets powered by Gemini AI</p>
        </div>
      </header>

      <main className="container main-content">
        <section className="card form-card">
          <form onSubmit={handleSubmit} noValidate>
            <div className="form-grid">
              <div className="field field-wide">
                <label htmlFor="destination">Destination *</label>
                <input
                  id="destination"
                  type="text"
                  placeholder="e.g., Goa, Jaipur, Spiti Valley, Tokyo"
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  disabled={loading}
                  required
                />
              </div>

              <div className="field">
                <label htmlFor="days">Days (1–7) *</label>
                <input
                  id="days"
                  type="number"
                  min="1"
                  max="7"
                  value={days}
                  onChange={(e) => setDays(e.target.value)}
                  disabled={loading}
                  required
                />
              </div>

              <div className="field">
                <label htmlFor="budget">Total Local Budget (INR)</label>
                <input
                  id="budget"
                  type="number"
                  min="300"
                  step="100"
                  placeholder="e.g., 15000 (optional)"
                  value={budget}
                  onChange={(e) => setBudget(e.target.value)}
                  disabled={loading}
                />
              </div>

              <div className="field">
                <label htmlFor="startDate">Start Date</label>
                <input
                  id="startDate"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  disabled={loading}
                />
              </div>

              <div className="field">
                <label htmlFor="travelStyle">Travel Style</label>
                <select
                  id="travelStyle"
                  value={travelStyle}
                  onChange={(e) => setTravelStyle(e.target.value)}
                  disabled={loading}
                >
                  {STYLE_OPTIONS.map((style) => (
                    <option key={style} value={style}>
                      {style}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="field interests-field">
              <label>Interests</label>
              <div className="chips-wrap">
                {INTEREST_OPTIONS.map((item) => {
                  const active = interests.includes(item);
                  return (
                    <button
                      type="button"
                      key={item}
                      className={`chip ${active ? 'chip-active' : ''}`}
                      onClick={() => toggleInterest(item)}
                      disabled={loading}
                    >
                      {item}
                    </button>
                  );
                })}
              </div>
            </div>

            <p className="disclaimer-note">
              Note: Cost estimates cover local stay, food, transit, and activities only. Long-distance flights, trains, or buses to/from the destination are excluded.
            </p>

            <button type="submit" className="btn-primary" disabled={loading}>
              {loading ? 'Planning your trip...' : 'Plan my trip'}
            </button>
          </form>

          {loading && (
            <div className="loading-box" role="status">
              <span className="spinner" aria-hidden="true" />
              <span>Planning your trip...</span>
            </div>
          )}

          {error && (
            <div className="error-box" role="alert">
              {error}
            </div>
          )}
        </section>

        {itinerary && (
          <section className="results-section">
            <div className="card overview-card">
              <div className="overview-top">
                <div>
                  <h2>{itinerary.tripTitle}</h2>
                  <p className="summary-text">{itinerary.summary}</p>
                </div>
                <div className="total-badge">
                  <span className="total-label">Est. Local Total</span>
                  <span className="total-value">{formatINR(itinerary.estimatedTotalCost)}</span>
                </div>
              </div>

              <div className="stats-grid">
                <div className="stat-box">
                  <span className="stat-label">Stay</span>
                  <span className="stat-value">{formatINR(breakdown.stay)}</span>
                </div>
                <div className="stat-box">
                  <span className="stat-label">Food</span>
                  <span className="stat-value">{formatINR(breakdown.food)}</span>
                </div>
                <div className="stat-box">
                  <span className="stat-label">Local Transit</span>
                  <span className="stat-value">{formatINR(breakdown.transport)}</span>
                </div>
                <div className="stat-box">
                  <span className="stat-label">Activities</span>
                  <span className="stat-value">{formatINR(breakdown.activities)}</span>
                </div>
              </div>

              <p className="disclaimer-note" style={{ marginTop: '12px', marginBottom: '12px' }}>
                Stay and Local Transit are trip-wide totals; Activities and Featured Meals are itemized below per day.
              </p>

              <div className="action-bar">
                <button type="button" className="btn-secondary" onClick={handleSaveTrip}>
                  {savedSuccess ? 'Saved!' : 'Save trip'}
                </button>
                <button type="button" className="btn-secondary" onClick={handleCopyText}>
                  {copied ? 'Copied!' : 'Copy itinerary'}
                </button>
              </div>
            </div>

            <div className="days-list">
              {(itinerary.days || []).map((dayItem) => (
                <article key={dayItem.day} className="card day-card">
                  <div className="day-header">
                    <span className="day-pill">Day {dayItem.day}</span>
                    <h3>{dayItem.theme}</h3>
                  </div>

                  <ul className="activity-list">
                    {(dayItem.activities || []).map((act, idx) => (
                      <li key={idx} className="activity-item">
                        <div className="activity-top">
                          <span className={`slot-badge slot-${(act.timeOfDay || '').toLowerCase()}`}>
                            {act.timeOfDay}
                          </span>
                          <strong className="activity-title">{act.title}</strong>
                          <span className="activity-cost">{formatINR(act.estimatedCost)}</span>
                        </div>
                        <p className="activity-desc">{act.description}</p>
                      </li>
                    ))}
                  </ul>

                  {dayItem.foodSuggestion && (
                    <div className="food-callout">
                      <div>
                        <strong>Local Food Pick:</strong> {dayItem.foodSuggestion.dish} —{' '}
                        <span>{dayItem.foodSuggestion.name}</span>
                      </div>
                      <span className="food-cost">
                        {formatINR(dayItem.foodSuggestion.estimatedCost)}
                      </span>
                    </div>
                  )}

                  {dayItem.dayTip && (
                    <p className="day-tip">
                      <strong>Tip:</strong> {dayItem.dayTip}
                    </p>
                  )}
                </article>
              ))}
            </div>

            {Array.isArray(itinerary.packingTips) && itinerary.packingTips.length > 0 && (
              <div className="card packing-card">
                <h3>Packing &amp; Seasonal Tips</h3>
                <ul className="packing-list">
                  {itinerary.packingTips.map((tip, idx) => (
                    <li key={idx}>{tip}</li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}

        {savedTrips.length > 0 && (
          <section className="card saved-section">
            <h3>Saved Trips ({savedTrips.length})</h3>
            <ul className="saved-list">
              {savedTrips.map((trip) => (
                <li key={trip.id} className="saved-item">
                  <div className="saved-info">
                    <strong>{trip.data?.tripTitle || trip.meta?.destination}</strong>
                    <span>
                      {trip.meta?.days}d • {trip.meta?.travelStyle} •{' '}
                      {formatINR(trip.data?.estimatedTotalCost)} • Saved {trip.savedAt}
                    </span>
                  </div>
                  <div className="saved-actions">
                    <button
                      type="button"
                      className="btn-small"
                      onClick={() => {
                        setItinerary(trip.data);
                        setError('');
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                    >
                      Open
                    </button>
                    <button
                      type="button"
                      className="btn-small btn-danger"
                      onClick={() => handleDeleteTrip(trip.id)}
                    >
                      Delete
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </div>
  );
}

