# WhatsAssist

[Open the simulator](https://whatsassist-tahir.vercel.app) · [Vercel dashboard](https://vercel.com/david-charles-projects/whatsassist-tahir)

## Start locally

Use Node.js 24. From the project root run

```powershell
Set-Location frontend
npm.cmd ci
npm.cmd run dev
```

If dependencies are already installed, skip the install. Vite hosts the same assistant handler locally. Run `npm.cmd run build` to check TypeScript and create the production bundle.

## Enable Gemini

1. Open [Vercel environment variables](https://vercel.com/david-charles-projects/whatsassist-tahir/settings/environment-variables).
2. Add `GEMINI_API_KEY` to Production. Paste the key in Value and mark it sensitive. Never use a VITE_ prefix.
3. Redeploy the latest production deployment in [Deployments](https://vercel.com/david-charles-projects/whatsassist-tahir/deployments). Reload the site.
4. Open Assistant to check configuration. Use Test chat to ask an open question. A configured status only checks key presence. A failed provider request shows a fallback notice.
5. Optionally override the model with `GEMINI_MODEL`. For local use add GEMINI_API_KEY to frontend/.env.local without replacing existing settings and restart Vite.

## Publish updates

Vercel builds `frontend/` from the `main` branch of [SohaibRamzan01/whatsassist-tahir](https://github.com/SohaibRamzan01/whatsassist-tahir). Run `npm.cmd run build` in `frontend` before pushing. Commit your changes and push to `origin main`. Check the production deployment in [Vercel](https://vercel.com/david-charles-projects/whatsassist-tahir/deployments). The live page's `app-revision` meta tag identifies the deployed Git commit when Vercel provides the SHA.

Git publishes application code. Changes to records in the browser stay in that browser. Use Settings to move business data between devices.

## Data and limits

Use fictional data. Each browser origin stores its own two sample workspaces. Settings → Export backup saves one business as plain JSON. Restore backup replaces the selected business after confirmation. Do this separately for each business when moving from localhost to production.

The assistant uses local rules until configured. Gemini may receive the question, up to six recent messages, the business name, hours and up to 40 products and 40 FAQs. Booking confirmation stays in application code. The simulator offers tomorrow at 11 AM. Other visits can be entered in Appointments.

There is no live WhatsApp delivery, login or shared production database. The public endpoint has a per-instance request throttle only. Limit provider quota before sharing widely. Put persistent rate controls and authentication in place before processing real customer data.

## Source and tests

- [frontend](frontend/) includes the React client and [Vercel function](frontend/api/assistant.js).
- [backend](backend/README.md) describes future Express integration.
- [database](database/README.md) covers the separate PostgreSQL design.
- [Demo walkthrough](docs/demo.md) covers the main checks.
- From the root run `node tests/simulator.test.mjs` and `node tests/assistant.test.mjs`.
- With Python Playwright and Chromium available run `python tests/deployed.py https://whatsassist-tahir.vercel.app` to check production in a fresh browser. Provider success and outage cases use simulated responses.

## Production AI checks

The default is `gemini-3.5-flash-lite`. One retry is allowed for temporary generation failures. Unless GEMINI_MODEL pins a model, the server can select another available stable Flash model. An unavailable provider leaves the simulator usable with a Fallback label. The key presence indicator alone does not verify generation.

Run `python tests/live_gemini.py` for three real production questions or `python tests/live_inventory.py` for one mobile inventory check. Both use fresh browser sessions and consume Gemini quota. The other Node tests do not call Google.
