# 30-All phone app

The iPhone and Android app for 30-All, built with Expo (SDK 58) and Expo Router. It talks to the same API as the web app at https://thirtyall.app, so players, scores and the leaderboard are shared.

## What's in it

Everything a player does on the web, laid out for a phone:

- **Sign up and log in:** email + password, 6-digit email code, forgot password.
- **Onboarding:** about you, home court (or submit a new one), photo or avatar, then "You're in" with the player ID.
- **Matches:** Me/All toggle, sliding date strip, calendar, the Love-Love empty state, pending scores to accept/reject/delete, and the 2-step **Add a score** sheet (singles/doubles, all 4 formats).
- **Players:** this season's leaderboard opened on your row, search, player profiles with head-to-head and favourites.
- **LIVE:** watch matches point by point (refreshes every 2 seconds). Umpires and admins can also umpire one: pick the court, format, players and first server, then score with two big buttons, take breaks with countdowns, and tap Save result to put it on the players' records. The scoring rules live in `../shared/live.ts`.
- **Inbox:** notifications grouped by day. **Profile:** record, tennis days, "Finish your profile", edit profile.

Admins tap **Admin** on their profile to open the web admin dashboard, where they can also make a player an umpire.

## How it fits with the rest of the repo

- Score rules, player IDs, reference lists, avatars and leaderboard maths come straight from `../shared`, so the app and API always agree.
- The phone app signs in with a token instead of a cookie: it sends `X-Client: mobile`, gets `{ token }` back from `/api/auth/login` and `/api/auth/verify`, keeps it in the phone's secure storage, and sends `Authorization: Bearer <token>`. This needs the matching change in `worker/auth.ts` to be deployed.

## Building it from GitHub (no local setup)

Builds run in the cloud on Expo (EAS Build), started from GitHub Actions.

**One-time setup**
1. On expo.dev, open the **qrono** organization settings → **Access tokens** and create a token for a robot user (for example `github-actions`).
2. On GitHub, open this repo's **Settings → Secrets and variables → Actions → New repository secret**. Name it `EXPO_TOKEN` and paste the token.

**Each build**
1. Go to **Actions → Mobile build → Run workflow**.
2. Pick the phone (`android`, `ios` or `all`) and the build type (`preview` for an install link to test with, `production` for the app stores).
3. The run takes about a minute to start the build. Its log ends with a link to the build on expo.dev, where you'll find the install link when it finishes (usually 10 to 20 minutes).

Builds go to the **Thirty All Mobile** project (`thirty-all-mobile`) on the `qrono` Expo account; the project ID and owner are set in `app.json`. On the first Android build, Expo creates the app's signing key automatically.

**iPhone** builds need a paid Apple Developer account, and the first one has to be run once interactively (`npx eas-cli@latest build --platform ios` from a computer) so Expo can sign in to Apple and create the certificates. After that, the GitHub workflow can build iPhone versions too.

## Over-the-air updates (no new install)

The app uses EAS Update: changes to the app's own code (screens, text, logic) can reach installed apps without a new build.

- **Send an update:** **Actions → Mobile update → Run workflow**. Pick the channel (`preview` for builds installed from an install link, `production` for app store builds). Describing the change is optional: left empty, the latest change's title is used.
- **On the phone:** the app checks when it opens or comes back to the front, downloads the update, and shows **"A new version of 30-All is ready · Restart"**. Ignore it and the update applies the next time the app is reopened.
- **When you need a new build instead** (Actions → Mobile build): after adding or upgrading anything native, such as a new Expo module, an `app.json` plugin or permission, or a new SDK. The app's runtime version is a *fingerprint* of its native code, so an update is only sent to builds it's compatible with. Nothing breaks if you forget; the phones just won't get that update until they have the new build.
- Builds made before EAS Update was added can't receive updates. Everyone needs to install one build made after it.

## Working on it

```bash
cd mobile
npm install
npx expo start            # scan the QR code with Expo Go
npm run typecheck
```

To point the app at a different server (for example `wrangler dev` on your computer), set `EXPO_PUBLIC_API_URL`, e.g. `EXPO_PUBLIC_API_URL=http://192.168.1.20:8787 npx expo start`.
