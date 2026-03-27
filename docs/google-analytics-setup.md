# Google Analytics 4 (GA4) setup

This project sends page views to **Google Analytics 4** from the Vite/React client using the official `gtag.js` integration. Analytics only runs when a measurement ID is configured; if it is omitted, no requests are made to Google.

## Prerequisites

- A [Google Analytics](https://analytics.google.com/) account
- Access to **Admin** for the GA4 property you want to use

## 1. Create or open a GA4 property

1. In Google Analytics, go to **Admin** (gear icon).
2. Under **Property**, confirm you are using a **GA4** property (not Universal Analytics only).
3. If you need a new property, use **Create Property** and follow the wizard.

## 2. Add a web data stream

1. In **Admin** → **Property** → **Data streams**, click **Add stream** → **Web**.
2. Enter your site URL (e.g. `https://yourdomain.com`) and a stream name.
3. Open the new stream. Copy the **Measurement ID**. It looks like `G-XXXXXXXXXX`.

That value is what you put in the environment variable below.

## 3. Configure the app

The client reads the public env variable `VITE_GA_MEASUREMENT_ID`.

1. Open `client/.env` (or your deployment environment variables).
2. Set:

   ```env
   VITE_GA_MEASUREMENT_ID=G-XXXXXXXXXX
   ```

   Replace `G-XXXXXXXXXX` with your **Measurement ID** from the data stream.

3. Restart the dev server (`npm run dev` in `client/`) so Vite picks up the change.
4. For production (e.g. Vercel), add the same variable in the project’s **Environment Variables** UI and redeploy. **Vite bakes env vars into the build**, so you must rebuild after changing them.

## 4. How it behaves in this codebase

- **SPA page views**: `GoogleAnalyticsRoot` (in `client/src/main.tsx`) loads `gtag.js` when `VITE_GA_MEASUREMENT_ID` is set and sends a virtual page view on each route change (`pathname` + `search`), including the first load.
- **Privacy / overlap**: This does not remove or replace other analytics (e.g. PostHog). Adjust your privacy policy and consent strategy if you serve users in regions with strict tracking rules.

## 5. Verify it works

1. In GA4, open **Reports** → **Realtime**.
2. Visit your site locally or in production with the env var set.
3. You should see at least one active user and page views within a short delay.

You can also use browser **Network** tab and filter for `google-analytics.com` or `googletagmanager.com` to confirm requests.

## 6. Troubleshooting

| Issue | What to check |
|--------|----------------|
| No data in Realtime | Measurement ID correct; env var name exactly `VITE_GA_MEASUREMENT_ID`; rebuild after env changes; ad blockers disabled for testing |
| Works locally but not in production | Variable set on the hosting provider and a new deployment after adding it |
| Duplicate page views | Usually caused by double-mounting the root or calling `config` twice; this app sends one view per route change from `GoogleAnalyticsRoot` |

## References

- [GA4 gtag.js (Web)](https://developers.google.com/analytics/devguides/collection/ga4)
- [Measure SPA page views](https://developers.google.com/analytics/devguides/collection/ga4/views)
