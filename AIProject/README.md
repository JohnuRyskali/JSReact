# Tiny Town Council

A responsive little town hall where three distinct Gemini councilor personas debate a motion and vote in one API request. Their opinions are read aloud using the browser's built-in speech synthesis, so no separate voice API is needed.

## Run locally

1. Install Node.js 18 or newer.
2. Run `npm install` in this folder.
3. Copy `.env.example` to `.env` and set `GEMINI_API_KEY` to a key from [Google AI Studio](https://aistudio.google.com/apikey). Keep this key private; the browser never receives it.
4. Run `npm run dev` and open the local address printed by Vite.

The three councilors are generated in one Gemini API request to reduce free-tier rate-limit usage. The default model is `gemini-3.5-flash-lite`; if a configured model returns HTTP 429 or 503, the app retries once with this fallback. Set `GEMINI_MODEL` to another model available to your API account if needed. Requests use `store: false`; without a configured key, the app displays a setup message instead of silently substituting fake AI opinions. Google AI Studio's free tier has usage and model limits, which can change. Google may use free-tier prompts to improve its products.

## Deploy

The GitHub Actions Pages workflow publishes this app at `https://johnuryskali.github.io/JSReact/AIProject/` when changes are pushed to `main`. GitHub Pages is static hosting, so it cannot run the Gemini API function or safely store its API key.

Deploy the `AIProject` folder to Vercel to host `api/council.js`. Add `GEMINI_API_KEY` and optionally `GEMINI_MODEL` in the Vercel project's environment variables. Then add the Vercel project URL as the `TINY_TOWN_API_URL` repository Actions variable in GitHub. Push to `main` again so the Pages build can include that API URL. The API allows requests from the GitHub Pages origin only.

Do not put the Gemini key in a `VITE_` variable or commit it to GitHub. `npm run deploy` is not used; the existing Pages workflow builds and publishes the app automatically after a push to `main`.

## Voice

The app uses the browser's Web Speech API. Choose “Hear their take” for an individual councilor, or “Hear the whole meeting” to play the council session and mayor's ruling. Available voices depend on the visitor's browser and operating system.
