# Backgrounder (mobile)

An Expo (SDK 58) client for [background-agents](https://github.com/jamesmurdza/background-agents). Check on your coding agents, watch them work live, send follow-ups and stop runs from your phone.

It talks to an existing background-agents deployment (the Next.js `web` package) over its API. **No server changes are needed**, except for push notifications (see below).

**Pre-releases:** an Android APK and an iOS Simulator build on the [Releases](https://github.com/tushcmd/backgrounder-mobile/releases) page.

## What works
<p align="center">
  <img src="docs/images/demo-15fps.gif" width="23%" alt="Demo: start an agent, watch it work, review the changes" />
</p>

<p align="center">
  <img src="docs/images/new-chat.jpg" width="23%" alt="New chat" />
  <img src="docs/images/chat.jpg" width="23%" alt="Chat with live agent output" />
  <img src="docs/images/changes.jpg" width="23%" alt="Changes and Open pull request" />
  <img src="docs/images/chat-list.jpg" width="23%" alt="Sidebar with chat list" />
</p>

The app follows the web app's mobile layout: a header with a menu button, a slide-in sidebar, and the composer at the bottom. There are no tabs.

- **Sign in with GitHub.** Reuses the server's desktop sign-in flow. The sign-in screen links to the privacy policy.
- **Sidebar.** Search, new chat, a repository filter, chats grouped by repository with branches nested under their parent, and a per-chat menu (rename, pin, branch, archive, delete). Triggers are listed here too. The avatar at the bottom opens Settings, Help, Docs and Sign out.
- **Header.** Chat title menu (rename, view changes, environment variables, skills, delete), credit warning, help, and a Commands sheet.
- **Chat view.** Markdown replies with syntax-highlighted code blocks (highlight.js, using the web app's colours for light and dark) and collapsible tool calls, with the output shown on tap.
- **Live output.** Follows the running agent turn over Server-Sent Events and reconnects from the last cursor. The server closes the stream on purpose every ~4 minutes, and the app also reconnects when it returns from the background.
- **Composer.** Repo and branch, an Edit/Plan switch, MCP, and agent and model pickers (agents and models with no API key are greyed out). Send follow-ups with the chat's agent and model, or stop a running agent.
- **Attachments.** Attach photos or files to a message with the paperclip, up to 20 files and 4 MB in total (the web limits). Needs a new native build for the pickers.
- **New chat.** Pick a repo (or a new repository), base branch, agent and model, write the first prompt and start. It starts from your saved defaults.
- **Git commands.** Merge, rebase, pull request, squash and branch from the Commands sheet, with conflict handling (abort), plus Share chat.
- **Changes.** The branch's diff per file, with a button to wake a sleeping sandbox and an **Open pull request** button that uses your PR description setting.
- **MCP servers.** Connect and remove GitHub, Gmail and vendor servers (Linear, Notion, Sentry and others) for a chat. Linking an account opens the system browser for the OAuth step.
- **Skills.** See installed skills, search the registry or pick from the suggested list, install and remove.
- **Environment variables.** Chat-level variables.
- **Triggers.** Scheduled and webhook jobs with their last run, an enable switch, and a detail page with **Run now**, the prompt and run history. Each run links to its chat and PR.
- **Push notifications.** A toggle in Settings registers this phone with the server, which then notifies when an agent finishes or fails (following your account's notification settings). Tapping a notification opens that chat. Two switches under it choose whether to be told when an agent finishes or commits; they are account settings, shared with the web app. Android first; needs the server's Expo push support and a new native build (see below).
- **Settings.** Account, credit balance and recent usage, default agent and model, PR description style, the pre-push hooks switch (Git), notifications, theme, an About section (version, privacy policy, docs, open-source licenses) and sign out.
- **Offline.** The last known data is cached on the device and shown when the server can't be reached.

Things that are set up on desktop (Netlify deploys, API keys and agent credentials, repo-wide environment variables, creating or editing jobs) show a "set up on desktop" prompt with a share-link button instead of opening the mobile browser.

## App icon and splash

The source artwork is in `assets/source/` (the light and dark mask SVGs, plus a monochrome version with the eyes cut out for Android themed icons). The PNGs in `assets/` are rendered from them:

| File | Used for |
|---|---|
| `icon.png` | default icon and iOS light icon (1024², white background) |
| `icon-dark.png` | iOS dark-mode icon (transparent) |
| `android-icon-foreground.png` | Android adaptive icon, on a white background, kept inside the safe zone |
| `android-icon-monochrome.png` | Android 13+ themed icon |
| `notification-icon.png` | Android notification icon: the same mark cropped to fill its canvas (white on transparent), because the themed icon's margins made it look tiny |
| `splash-icon.png` / `splash-icon-dark.png` | splash screen on `#fcfcfc` / `#070709` (the app's background colours) |
| `favicon.png` | web |

Icon and splash changes only show up in a new native build.

## Styling

- **[Uniwind](https://docs.uniwind.dev)** (Tailwind v4 for React Native) with `className` on React Native components.
- **[React Native Reusables](https://reactnativereusables.com)** (shadcn for React Native) in `src/components/rn`, copied from its Uniwind registry. Add more with `npx @react-native-reusables/cli@latest add <name>`; `components.json` points it at that folder.
- **Theme:** `src/global.css` holds the web app's shadcn tokens (oklch, copied from `packages/web/app/globals.css`) for light and dark, plus app-only `success`, `warning`, `diff-add` and `diff-remove`. It follows the system theme.
- **Icons:** Lucide, like the web app, by name through `<Glyph name="…" />` in `src/components/icons.tsx`.
- `src/components/ui.tsx` wraps the RNR pieces into the app's small kit (Button, Card, Row, Badge, EmptyState…).
- `src/lib/theme.ts` keeps hex copies of the tokens for the few places that need a colour value rather than a class (navigation header and tab bar).

Screens and components are styled with `className` only. There is no `StyleSheet`.

Dialogs: errors and confirmations use `Alert` from `src/lib/alert.ts`, which has React Native's call shape but draws an in-app dialog (`AlertHost`, mounted once in the root layout). Don't import `Alert` from `react-native`.

Uniwind setup needed new native modules (`react-native-svg`, `react-native-reanimated`, `react-native-worklets`), so this version needs a **new development build**.

## Run it

```bash
npm install
EXPO_PUBLIC_SERVER_URL=https://your-deployment.example npx expo start
```

The server URL can also be typed on the sign-in screen.

- **Native builds:** the app uses native modules that Expo Go doesn't ship (reanimated 4, worklets, svg, keyboard-controller), so use a development build (`npx expo run:android`, or `eas build --profile development`). The sign-in redirect uses the `background-agents://` scheme, and only a build with that scheme registered can receive it.
- **Web:** for UI work only. Browsers block the `Cookie` header, so API calls fail there.

After changing dependencies, run `npx expo install --check`. If `node_modules` looks stale (it reports the wrong SDK), delete it and run `npm install` first.

## Build

```bash
# Android APK (installs directly). arm64 only, about half the size of a universal build.
eas build --platform android --profile preview
# For an x86 emulator or an old 32-bit phone, use the larger universal APK instead:
# eas build --platform android --profile preview-universal

# iOS simulator build (Mac with Xcode, no Apple Developer account needed)
eas build --platform ios --profile ios-simulator
```

An iOS build for a real iPhone needs a paid Apple Developer account (TestFlight or ad hoc). iOS hasn't been tested yet.

## Push notifications (Android)

The app registers an Expo push token with `POST /api/user/push-subscriptions` (`kind: "expo"`) and the server sends through Expo. The server side is in `jamesmurdza/background-agents`; until it is deployed, turning the toggle on shows "This server doesn't support push notifications yet" and stays off. Push can't be tested in Expo Go or on an emulator: it needs a development or preview build on a physical phone.

One-time setup for Android (nothing here is committed to git):

1. In the [Firebase console](https://console.firebase.google.com), create a project and add an Android app with the package name `dev.tushdev.backgroundagents`. Download `google-services.json`.
2. Give it to EAS as a file variable (it is read by `app.config.ts`):
   ```bash
   eas env:create --name GOOGLE_SERVICES_JSON --type file --value ./google-services.json --visibility secret --environment preview --environment production
   ```
   For a local build, keep the file at the project root instead; it is gitignored.
3. In Firebase, go to Project settings, Service accounts, and generate a new private key (an FCM V1 service account). Upload it to EAS:
   ```bash
   eas credentials --platform android
   ```
   Choose a build profile (the key is stored for the app, so it works for every profile), then Google Service Account, then "Manage your Google Service Account Key for Push Notifications (FCM V1)", and upload the JSON.
4. Build and install a new native build (this is not an OTA update):
   ```bash
   eas build --platform android --profile preview
   ```

How it fits together: `src/lib/push.ts` holds the logic with no native imports (tested in `tests/push.test.ts`), `src/lib/pushNative.ts` wires in the real modules, `src/hooks/usePush.ts` drives the Settings toggle, and `src/components/PushListeners.tsx` handles taps and token changes.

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
  app/                   expo-router screens
    _layout.tsx          providers + stack
    index.tsx            new chat (welcome view + composer)
    chat/[id]/index.tsx  messages, live status, composer, stop
    chat/[id]/changes.tsx  diff + open PR
    chat/[id]/env.tsx, skills.tsx  from the chat title menu
    triggers.tsx         scheduled and webhook jobs
    job/[id].tsx         job detail, run now, run history
    settings.tsx         account and preferences
    sign-in.tsx
    auth.tsx             catches the sign-in deep link when it arrives as a link (Android)
  components/
    rn/                  React Native Reusables components (Uniwind)
    Shell, AppHeader, Sidebar, SearchOverlay, Composer   the web mobile layout
    CommandsSheet, GitDialog, McpSheet, HelpSheet, BottomSheet, PickerSheet, ChatDialogs
    MessageView.tsx, CodeBlock.tsx, AlertHost.tsx, skeletons.tsx, icons.tsx, ui.tsx
  global.css             Tailwind v4 + Uniwind + theme tokens
  hooks/
    queries.ts           TanStack Query: chats, jobs, settings, repos, changes, PRs
    useAgentStream.ts    follows the active turn, writes snapshots into the cache
  lib/
    api.ts               API client + session cookie
    auth.tsx             sign-in flow + token storage
    agentStream.ts, sse.ts  SSE stream with cursor reconnect (pure, tested)
    persist.ts           query cache saved to a file for offline use
    desktop.ts           "set up on desktop" prompt
    alert.ts             in-app replacement for Alert (pure queue, tested)
    highlight.ts         code highlighting for chat (highlight.js, web palettes)
    push.ts, pushNative.ts  push registration logic (pure, tested) and its native wiring
    types.ts             API types (hand-copied from packages/common, which isn't published)
    vendor/              agent, model and MCP lists copied from the web app
tests/                   node:test unit tests
```

## Checks

```bash
npm run typecheck
npm test
npx expo lint
```

## Not built yet

- Push notifications on iOS (needs Apple credentials).
- The terminal.
- Creating or editing jobs, managing API keys, Netlify deploys and repo-wide environment variables (all done on desktop).
- Uploading skills as a zip.
- iOS has not been built or tested.

## License

Apache-2.0, see [LICENSE](LICENSE). Code adapted from [background-agents](https://github.com/jamesmurdza/background-agents) (Apache-2.0) and [React Native Reusables](https://github.com/founded-labs/react-native-reusables) (MIT) is listed in [NOTICE](NOTICE).
