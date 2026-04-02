# Google Analytics 4 (GA4) setup

This project loads **Google Analytics 4** from `client/index.html` using the official `gtag.js` snippet. Vite substitutes `%VITE_GA_MEASUREMENT_ID%` from your env at dev and build time. If the variable is missing or empty, the inline script skips loading GA. **Localhost** (`localhost`, `127.0.0.1`, `[::1]`) never loads GA so local development does not send hits to your property.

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

- **Initial load**: The snippet in `client/index.html` registers your measurement ID and fires a page view for the first URL the user opens.
- **Client-side (React Router) navigations**: HTML-only GA does **not** automatically record route changes as separate page views. If you need per-route reporting, add `gtag` calls on navigation (e.g. in a small React effect) or rely on other analytics (PostHog already captures `$pageview` in this app).
- **Privacy / overlap**: This does not remove or replace other analytics (e.g. PostHog). Adjust your privacy policy and consent strategy if you serve users in regions with strict tracking rules.

## 5. Verify it works

1. In GA4, open **Reports** → **Realtime**.
2. Visit your **deployed** site (or a non-localhost preview URL); localhost is excluded from GA by design.
3. You should see at least one active user and page views within a short delay.

You can also use browser **Network** tab and filter for `google-analytics.com` or `googletagmanager.com` to confirm requests.

## 6. Troubleshooting

| Issue | What to check |
|--------|----------------|
| No data in Realtime | Measurement ID correct; env var name exactly `VITE_GA_MEASUREMENT_ID`; rebuild after env changes; ad blockers disabled for testing |
| Works locally but not in production | Variable set on the hosting provider and a new deployment after adding it |
| Route changes missing in GA | Expected with HTML-only setup; only the first load is a GA page view unless you add SPA virtual page views in code |

## References

- [GA4 gtag.js (Web)](https://developers.google.com/analytics/devguides/collection/ga4)
- [Measure SPA page views](https://developers.google.com/analytics/devguides/collection/ga4/views)
