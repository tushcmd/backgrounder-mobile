# Background Agents — mobile

An Expo (SDK 58) client for [background-agents](https://github.com/jamesmurdza/background-agents). Check on your coding agents, watch them work live, send follow-ups and stop runs from your phone.

It talks to an existing background-agents deployment (the Next.js `web` package) over its API. **No server changes are needed.**

## What works

- **Sign in with GitHub.** Reuses the server's desktop sign-in flow.
- **Chat list.** Pinned chats first, a "Running" badge, pull to refresh.
- **Chat view.** Markdown replies and collapsible tool calls, with the output shown on tap.
- **Live output.** Follows the running agent turn over Server-Sent Events and reconnects from the last cursor. The server closes the stream on purpose every ~4 minutes, and the app also reconnects when it returns from the background.
- **Follow-ups and stopping.** Send a follow-up prompt, using the chat's agent and model, or stop a running agent.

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
    index.tsx          chat list (redirects to sign-in when signed out)
    sign-in.tsx
    auth.tsx           catches the sign-in deep link when it arrives as a link (Android)
    chat/[id].tsx      messages, live status, composer, stop
  components/MessageView.tsx
  hooks/
    queries.ts         TanStack Query: chats, chat, send (optimistic), stop
    useAgentStream.ts  follows the active turn, writes snapshots into the cache
  lib/
    api.ts             API client + session cookie
    auth.tsx           sign-in flow + token storage
    agentStream.ts     SSE stream with cursor reconnect and backoff (pure, tested)
    sse.ts             SSE parser (pure, tested)
    types.ts           API types (hand-copied from packages/common, which isn't published)
tests/                 node:test unit tests
```

## Checks

```bash
npm run typecheck
npm test
```

## Not built yet

- Creating a new chat: repo and branch picker, `POST /api/chats`.
- Push notifications when a turn finishes. This needs a server change to store Expo push tokens and notify on completion.
- Attachments, plan mode, choosing a model per message, the terminal, diffs.
- Scheduled jobs.
