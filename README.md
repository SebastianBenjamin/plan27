# 2027 Plan: Netlify PWA

Your 2027 plan as an installable phone app. It uses the same Google Sheet as the Claude version. You sign in once with Google, and **push notifications** reach your phone at each reminder's time.

```
public/                 the app (index.html, service worker, manifest, icons)
netlify/functions/      backend
  login.mjs             Google sign-in -> 180-day session cookie (only ALLOWED_EMAIL)
  me.mjs                who is signed in / sign out
  sheets.mjs            reads and writes your sheet (only SHEET_ID, only the app's tabs)
  calendar.mjs          Google Calendar copies of reminders (optional)
  push.mjs              saves this phone's push subscription, sends a test
  notify.mjs            runs every 5 min: pushes reminders that are due
  notify-cron.mjs       same, for an external cron if Netlify limits the schedule
tests/                  366 checks (npm test)
```

Setup takes about 20 minutes, done once.

---

## 1. Google Cloud (about 10 min)

Go to https://console.cloud.google.com and sign in with the Google account that owns the sheet.

1. **Create a project**, for example `plan27`.
2. **Enable two APIs:** APIs & Services → Library → enable **Google Sheets API** and **Google Calendar API**.
3. **Service account** (the app's server uses this to read and write your sheet):
   - IAM & Admin → Service accounts → **Create**. Name it `plan27`. Skip the optional role steps.
   - Open it → Keys → Add key → **JSON**. A file downloads. Keep it private and never commit it.
   - Copy its email (`plan27@<project>.iam.gserviceaccount.com`).
4. **Share the sheet** with that service-account email as **Editor** (Share button in Google Sheets).
5. **Share your calendar** with it. This is only needed for Google Calendar copies. In Google Calendar → Settings → your calendar → *Share with specific people* → add the service-account email → **Make changes to events**.
6. **OAuth client for sign-in:**
   - APIs & Services → OAuth consent screen → External → fill the app name and your email → add **your Gmail as a test user**. Only the basic sign-in scopes are used, so Google verification isn't needed.
   - Credentials → Create credentials → **OAuth client ID** → *Web application*.
   - **Authorized JavaScript origins:** `https://<your-site>.netlify.app` (add your custom domain later if you use one). Leave redirect URIs empty.
   - Copy the **Client ID**.

## 2. Push keys (1 min)

```bash
npx web-push generate-vapid-keys
```
Keep the public and private key.

## 3. Netlify (about 5 min)

1. Put this folder in a GitHub repo, then Netlify → **Add new site → Import from Git**. The build settings come from `netlify.toml`.
   *Or use the CLI:* `npm i -g netlify-cli && netlify init && netlify deploy --prod`.
2. Site configuration → **Environment variables**. Add every variable from `.env.example`:

| Variable | Value |
|---|---|
| `GOOGLE_CLIENT_ID` | OAuth client ID from step 1.6 |
| `ALLOWED_EMAIL` | your Gmail. Only this account can sign in |
| `SESSION_SECRET` | 48+ random characters: `openssl rand -hex 24` |
| `SHEET_ID` | `1hE7R5UMPf6hv4N_AHEe1nT9qGZBCWFRtCINVIrVLxmc` |
| `CALENDAR_ID` | your Gmail (your main calendar) |
| `GOOGLE_SA_EMAIL` | `client_email` from the JSON key |
| `GOOGLE_SA_KEY` | `private_key` from the JSON key. Paste it as is; `\n` or real line breaks both work |
| `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` | from step 2 |
| `VAPID_SUBJECT` | `mailto:you@gmail.com` |
| `TIME_ZONE` | `Asia/Kolkata` |
| `CRON_SECRET` | another random string (only for the external-cron fallback) |

3. **Redeploy** after adding the variables: Deploys → Trigger deploy. The build writes `public/config.js` from them.
4. Go back to Google Cloud and make sure the OAuth client's JavaScript origin matches your real Netlify URL.

## 4. On your phone

1. Open `https://<your-site>.netlify.app` in **Chrome (Android)** or **Safari (iPhone)**.
2. Set your **4-digit PIN**, then **Sign in with Google**.
3. **Add to Home screen**:
   - Android: Chrome **⋮** → *Add to Home screen* (or *Install app*).
   - iPhone: **Share** → *Add to Home Screen*.

   Open it from the new icon from now on.
4. In the app: **Reminders** (bell) → **Phone notifications → Turn on** → allow → **Send test**.
   - iPhone needs iOS 16.4 or later, and the app must be opened **from the Home Screen icon** before notifications can be turned on.
5. Optional: **Google Calendar copies**. If push works, you can switch this off in Reminders to avoid getting two pings per reminder. It offers to remove the existing calendar events.

## 5. If notifications only arrive hourly

The `notify` function is scheduled for every 5 minutes. If your Netlify plan runs schedules less often (check *Logs → Functions → notify*), use a free external cron instead:

1. https://cron-job.org → create a job, every 5 minutes, URL:
   `https://<your-site>.netlify.app/api/notify-cron?key=<CRON_SECRET>`
2. Each reminder still fires only once per day; repeat runs are ignored. A run catches anything up to 90 minutes late (change this with a `CATCHUP_MINUTES` variable).

## How notifications decide what to send

- The server reads the **Reminders** tab, the same one the app edits.
- A reminder fires when it's due **today** and its **Time** has passed, once per day.
- Reminders with no time fire at **08:00**.
- Jobs set to "count from when done" (beard trim, haircut…) also nag once a day while **overdue** until you tap Done.
- Tapping a notification opens the app.

## Security

- **Sign-in:** only `ALLOWED_EMAIL` can sign in. Google verifies the account, and the server checks the token's audience and expiry.
- **Session:** a signed, HttpOnly, Secure, SameSite=Strict cookie that lasts 180 days. Changing `ALLOWED_EMAIL` or `SESSION_SECRET` signs every device out.
- **Requests:** every data call needs the session plus an app header, which blocks cross-site requests. The server only touches `SHEET_ID` (the app's tabs) and `CALENDAR_ID`, whatever the browser sends.
- **The app's 4-digit PIN** is a privacy screen on each device. The Google session is the real lock.
- **Keys** live only in Netlify environment variables. `.gitignore` keeps keys and `config.js` out of git.

## Develop and test

```bash
npm install
npm test                 # 366 checks: backend (54) + app (312)
npx netlify dev          # local: http://localhost:8888 (add it to the OAuth client's origins)
```

## Troubleshooting

| Symptom | Fix |
|---|---|
| "Setup isn't finished: GOOGLE_CLIENT_ID is missing" | Add the variable, then redeploy |
| Google button says origin not allowed | Add your exact site URL to the OAuth client's JavaScript origins |
| "That Google account isn't allowed" | Sign in with the `ALLOWED_EMAIL` account |
| "Couldn't reach your sheet" | Share the sheet with the service-account email as Editor |
| Calendar copies fail | Share your calendar with the service account (*Make changes to events*), and set `CALENDAR_ID` |
| No notifications | Reminders → Send test. Check that phone settings allow notifications for the app, and look at *Functions → notify* logs |
