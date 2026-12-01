# Background Agents — mobile

An Expo (SDK 58) client for [background-agents](https://github.com/jamesmurdza/background-agents). Check on your coding agents, watch them work live, send follow-ups and stop runs from your phone.

It talks to an existing background-agents deployment (the Next.js `web` package) over its API. **No server changes are needed.**

## What works

- **Sign in with GitHub.** Reuses the server's desktop sign-in flow.
- **Chat list.** Pinned chats first, a "Running" badge, pull to refresh.
- **Chat view.** Markdown replies and collapsible tool calls, with the output shown on tap.
- **Live output.** Follows the running agent turn over Server-Sent Events and reconnects from the last cursor. The server closes the stream on purpose every ~4 minutes, and the app also reconnects when it returns from the background.
- **Follow-ups and stopping.** Send a follow-up prompt, using the chat's agent and model, or stop a running agent.
- **New chat.** Pick a repo (or a new repository), base branch, agent and model, write the first prompt and start. It starts from your saved defaults, and greys out agents or models with no API key.
- **Changes.** The branch's diff per file, with a button to wake a sleeping sandbox and an **Open pull request** button that uses your PR description setting.
- **Jobs.** Scheduled and webhook jobs with their last run, an enable switch, and a detail page with **Run now**, the prompt and run history. Each run links to its chat and PR.
- **Settings.** Account, credit balance and recent usage, default agent and model, PR description style, sign out. API keys are still managed on the web app.

There are three tabs: Chats, Jobs and Settings. Icons are Feather from `@expo/vector-icons`. Colours come from the web app's shadcn tokens, converted to hex in `src/lib/theme.ts` with light and dark sets. No new native modules were added after the first development build, so an existing dev APK keeps working.

## Run it

```bash
npm install
EXPO_PUBLIC_SERVER_URL=https://your-deployment.example npx expo start
```

The server URL can also be typed on the sign-in screen.

- **iOS:** Expo Go works.
- **Android:** use a development build (`npx expo run:android` or `eas build --profile development`). The sign-in redirect uses the `background-agents://` scheme, and only a build with that scheme registered can receive it.
- **Web:** for UI work only. Browsers block the `Cookie` header, so API calls fail there.

## How sign-in works

1. The app opens `{server}/auth/electron-start?state=<random>` in an auth browser session.
2. That page runs GitHub OAuth, gets a 30-day NextAuth JWT from `/api/auth/electron-token`, and redirects to `background-agents://auth?token=…&state=…`.
3. The app checks that `state` matches, then stores the token in SecureStore (Keychain or Keystore).
4. API calls send the token as the NextAuth session cookie: `__Secure-next-auth.session-token` on https, `next-auth.session-token` on http. Requests use `credentials: "omit"` so the platform cookie jar can't interfere.

A `401` signs you out. The token lasts 30 days, after which you sign in again.

**Cleaner long-term fix:** let `requireAuth` in `packages/web/lib/db/api-helpers.ts` accept `Authorization: Bearer <jwt>`, decoded with `next-auth/jwt`'s `decode`. Then the app can drop the cookie header.

## Layout

```
src/
  app/                 expo-router screens
    _layout.tsx        providers + stack
    (tabs)/            Chats, Jobs, Settings (auth guard in _layout.tsx)
    new-chat.tsx       modal: repo, branch, agent, model, first prompt
    chat/[id]/index.tsx  messages, live status, composer, stop
    chat/[id]/changes.tsx  diff + open PR
    job/[id].tsx       job detail, run now, run history
    sign-in.tsx
    auth.tsx           catches the sign-in deep link when it arrives as a link (Android)
  components/          MessageView, PickerSheet, ui (Button, Card, Row, Badge…)
  hooks/
    queries.ts         TanStack Query: chats, jobs, settings, repos, changes, PRs
    useAgentStream.ts  follows the active turn, writes snapshots into the cache
  lib/
    api.ts             API client + session cookie
    auth.tsx           sign-in flow + token storage
    agentStream.ts     SSE stream with cursor reconnect and backoff (pure, tested)
    sse.ts             SSE parser (pure, tested)
    types.ts           API types (hand-copied from packages/common, which isn't published)
    vendor/            agent + model lists copied from packages/common
tests/                 node:test unit tests
```

## Checks

```bash
npm run typecheck
npm test
npx expo lint
```

## Not built yet

- Push notifications when a turn finishes. This needs a server change to store Expo push tokens and notify on completion.
- Attachments, plan mode, choosing a model per message, the terminal.
- Creating or editing jobs (do that on the web app).
- Managing API keys.
