# Personalized Travel Itinerary Planner

An AI-powered web app that creates personalized, day-wise travel itineraries based on a traveller's destination, trip length, budget, start date, interests, and preferred travel style.

**Live demo:** [Add your Vercel deployment URL]  
**GitHub repository:** [Add your repository URL]

## Problem

Planning a trip often means researching attractions, local food, activities, transport, and costs across multiple websites. Generic travel suggestions may also fail to match a person's budget, interests, or travel style. This can make the planning process time-consuming and confusing.

## Solution

The Personalized Travel Itinerary Planner collects a traveller's preferences through a simple form and uses the Google Gemini API to generate a structured itinerary. The result is displayed in an easy-to-follow, day-wise format, with activities, food suggestions, estimated costs, a budget breakdown, daily tips, and packing tips.

The generated costs are planning estimates in INR, not live prices or confirmed bookings.

## Tech Stack

- **Frontend:** React with Vite
- **Styling:** CSS
- **Backend:** Vercel Serverless Function (Node.js)
- **AI:** Google Gemini API
- **Deployment:** Vercel
- **Version control:** Git and GitHub
- **Browser storage:** localStorage, if the optional saved-trips feature is enabled

## How It Works

1. The user enters a destination and trip duration.
2. The user can add a budget, start date, interests, and travel style.
3. The React frontend sends these details as a JSON `POST` request to `/api/itinerary`.
4. The Vercel serverless function reads the Gemini API key from an environment variable and sends the trip details to Gemini with instructions and a defined JSON response structure.
5. Gemini returns the itinerary as JSON.
6. The backend parses the response and sends it to the frontend.
7. React displays the result as day-wise cards, including activities, food suggestions, estimated costs, tips, and packing tips.

The API key is kept on the server and should not be committed to the GitHub repository.

## Run Locally

### Prerequisites

- Node.js (LTS)
- npm
- Git
- A Google Gemini API key
- A Vercel account and Vercel CLI for running the serverless API locally

### Setup

1. Clone the repository and open the project folder:

   ```bash
   git clone [YOUR_GITHUB_REPOSITORY_URL]
   cd travel-itinerary-planner
   ```

2. Install the dependencies:

   ```bash
   npm install
   ```

3. Create a `.env.local` file in the project root and add your Gemini API key:

   ```env
   GEMINI_API_KEY=your_gemini_api_key
   ```

   Keep `.env.local` out of Git. Do not publish or share your API key.

4. Run the application with Vercel's local development environment so that the `/api/itinerary` serverless function is available:

   ```bash
   npx vercel dev
   ```

5. Open the local URL shown in the terminal.

**Frontend-only preview:** You can also run `npm run dev` to preview the Vite frontend. The itinerary-generation API route requires the Vercel development environment described above.

## Screenshots

Add 2–3 screenshots of the application here, such as:

- The trip preference form
- A generated itinerary showing the day-wise cards
- The budget breakdown and packing tips

## Future Scope

- Add a map view to show the locations and route for each day.
- Allow users to export their itinerary as a PDF.
- Explore live price and travel information integrations.
- Add user accounts so travellers can manage trips across sessions.
- Improve itinerary recommendations with more detailed travel preferences.

## Security Notes

- Store `GEMINI_API_KEY` in local environment variables or Vercel Environment Variables.
- Never commit `.env.local` or expose the API key in frontend code.
- Treat generated costs as estimates; the application does not make bookings or guarantee live prices.
