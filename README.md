# SmogWise | Urban Air Quality Assistant
PromptWars Virtual, Main Challenge 06 • Urban Air Quality Assistant

[Try the public demo](https://smogwise-promptwars-06.buzzy-pin-1866.chatgpt.site/) · [Watch the walkthrough](https://drive.google.com/file/d/1x577ytxgl0-sLVIwgX5_VXl7ictRSFbW/view?usp=drive_link)

SmogWise turns a local AQI reading into an outdoor, home and travel plan for a household. It distinguishes exposure reduction from source reduction and estimates the routine change as solo-car kilometres potentially avoided, not claimed pollution reduction.

## Run
Requires Node.js 20+ (tested with Node 24). No dependencies to install.
```sh
npm test
npm start
# Open http://localhost:3000 and click Try a sample → Build my plan.
```
With the owner's API organization, set `GEMINI_API_KEY` privately as a server environment variable and restart. Default model is `gemini-2.5-flash`; `GEMINI_MODEL` can select another compatible Gemini 2.5 model. Use a project-restricted key and set API quota/budget safeguards before making the app public. Do not include the key in the repo, a browser bundle, or the submission. Without a key or when a model response fails, the site labels and uses a complete rules-based plan. The included tests use mock Gemini responses; they don't establish working credentials or a particular deployment's quota.

## Architecture and prompt design
- Browser: responsive, keyboard-accessible HTML/CSS, plain JavaScript and shared pure planning logic. Manual AQI and a clearly fictional sample are available with no external API.
- Optional city estimates: Open-Meteo/CAMS, U.S. AQI, model timestamp shown in IST, not an Indian station reading. For exact local advisories consult CPCB/local authorities. Distinct U.S. and India AQI thresholds are never converted or silently merged.
- Planning: deterministic classification, vetted suggestions, simple auditable distance arithmetic. The app sends categories and approved action labels to Gemini, not names, raw travel inputs or precise location. Gemini ranks the approved action IDs according to household context and never supplies free-form air-quality or medical advice. The server and client validate outputs; invented, missing or duplicate IDs are rejected. If you deploy beyond a demo, consider per-client rate limits, provider terms and cost controls.
- Sources: [CPCB National AQI](https://www.cpcb.nic.in/displaypdf.php?id=bmF0aW9uYWwtYWlyLXF1YWxpdHktaW5kZXgvQWJvdXRfQVFJLnBkZg), [AirNow](https://www.airnow.gov/aqi/aqi-basics/), [US EPA](https://www.epa.gov/wildfires/indoor-air-filtration), [Open-Meteo/CAMS](https://open-meteo.com/en/docs/air-quality-api). Verify Open-Meteo plan and attribution requirements before commercial use.

## Build the portable hosting worker

`node scripts/build-worker.mjs` bundles the same UI and planning rules into `dist/server/index.js`. It exports a standard Fetch API handler. For deployment, use the host's secure environment control to provide `GEMINI_API_KEY` only if you want to enable live Gemini ranking; without that key the bundled worker provides the labelled rules fallback. `npm test` covers Node and Worker request handling, mocked Gemini, and failure paths.

## AI disclosure

ChatGPT assisted with development, documentation, and tests. The public demo uses the labeled rules fallback. Gemini ranking is implemented and tested with mocked responses; it is not enabled on the public demo.
