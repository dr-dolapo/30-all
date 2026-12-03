# 30-All phone app

The iPhone and Android app for 30-All, built with Expo (SDK 58) and Expo Router. It talks to the same API as the web app at https://thirtyall.app, so players, scores and the leaderboard are shared.

## What's in it

Everything a player does on the web, laid out for a phone:

- **Sign up and log in:** email + password, 6-digit email code, forgot password.
- **Onboarding:** about you, home court (or submit a new one), photo or avatar, then "You're in" with the player ID.
- **Matches:** Me/All toggle, sliding date strip, calendar, the Love-Love empty state, pending scores to accept/reject/delete, and the 2-step **Add a score** sheet (singles/doubles, all 4 formats).
- **Players:** this season's leaderboard opened on your row, search, player profiles with head-to-head and favourites.
- **Inbox:** notifications grouped by day. **Profile:** record, tennis days, "Finish your profile", edit profile.

Admins tap **Admin** on their profile to open the web admin dashboard.

## How it fits with the rest of the repo

- Score rules, player IDs, reference lists, avatars and leaderboard maths come straight from `../shared`, so the app and API always agree.
- The phone app signs in with a token instead of a cookie: it sends `X-Client: mobile`, gets `{ token }` back from `/api/auth/login` and `/api/auth/verify`, keeps it in the phone's secure storage, and sends `Authorization: Bearer <token>`. This needs the matching change in `worker/auth.ts` to be deployed.

## Trying it on your phone (no local setup)

Builds run in the cloud with EAS. You need a free Expo account.

- **Android:** `npx eas-cli@latest build --profile preview --platform android` gives an APK link you can open on the phone.
- **iPhone:** `npx eas-cli@latest build --profile preview --platform ios` needs an Apple Developer account; the build is installed through a link for registered devices. For the App Store use `--profile production`, then `eas submit`.

EAS can also build automatically from GitHub (expo.dev → your project → GitHub → connect `dr-dolapo/30-all`, base directory `mobile`).

## Working on it

```bash
cd mobile
npm install
npx expo start            # scan the QR code with Expo Go
npm run typecheck
```

To point the app at a different server (for example `wrangler dev` on your computer), set `EXPO_PUBLIC_API_URL`, e.g. `EXPO_PUBLIC_API_URL=http://192.168.1.20:8787 npx expo start`.
