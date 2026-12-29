This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md

# This project: Backgrounder (mobile)

An Expo SDK 58 client for the web app in `jamesmurdza/background-agents` (Next.js, `packages/web`). It talks to a deployed server over its API. **No server changes are needed or assumed**, apart from push notifications (the server must accept `kind: "expo"` tokens). Read `README.md` for the feature list and layout.

## Stack and conventions

- TypeScript strict, expo-router (`src/app`), TanStack Query (persisted to a file for offline use), expo-secure-store, SSE through `expo/fetch`, react-native-keyboard-controller, lucide icons.
- **Styling: Uniwind with `className` only. Never use `StyleSheet`.** `className` works on React Native core components; wrap third-party components with `withUniwind`.
- **Components: React Native Reusables** in `src/components/rn`, copied from its Uniwind registry (`npx @react-native-reusables/cli@latest add <name>`). Check the copy for `StyleSheet` and fix imports to `@/components/rn/` and `@/lib/`. Keep their MIT notice in `NOTICE`.
- Icons go through `<Glyph name="..." />` in `src/components/icons.tsx`; add a name there to use a new Lucide icon.
- Loading states use skeletons from `src/components/skeletons.tsx`, not spinners. Spinners stay only on buttons and the "agent running" indicator.
- Layout follows the web app's mobile layout (header, slide-in sidebar, composer). There are no tabs. When unsure how something should look or behave, read the web code and match it.
- Alerts and confirmations use `Alert` from `@/lib/alert` (same call shape as React Native's, drawn in the app's own style by `AlertHost`). Never import `Alert` from `react-native`.
- Code blocks in chat use `CodeBlock` and `src/lib/highlight.ts`, which copy the web app's highlight.js token mapping and `--sh-*` palettes. Keep them in sync with the web.
- Haptics and storage go through `src/lib/haptics.ts` and `src/lib/storage.ts`.

## Talking to the server

- Auth is a NextAuth session token sent as a cookie header (`src/lib/api.ts`, `src/lib/auth.tsx`). Requests use `credentials: "omit"`. A 401 signs the user out.
- Live output is an SSE stream with cursor reconnects (`src/lib/agentStream.ts`, `sse.ts`). The server closes it about every 4 minutes on purpose.
- Types in `src/lib/types.ts` and the lists in `src/lib/vendor/` are hand-copied from the web repo's unpublished packages. Keep them in sync with the web code, and never invent endpoints. Check the route in `packages/web/app/api` first.

## Licensing

The project is Apache-2.0. Files adapted from `jamesmurdza/background-agents` (Apache-2.0) are listed in `NOTICE` and carry a short header. If you copy more code from the web repo, add it to `NOTICE` and put the same header on it.

## Things that are deliberately not in the app

- **Desktop-only setup:** Netlify deploys, API keys and agent credentials, repository-wide environment variables, and creating or editing scheduled jobs. The app uses `desktopOnly()` in `src/lib/desktop.ts` to show a "set up on desktop" prompt with a share-link button. Don't open the mobile browser for these.
- **Payments and credit purchases:** left out because of Apple's in-app purchase rules.
- The terminal, skill zip upload and iOS push notifications are not built yet. Android push is built but needs the server's Expo push support (kind "expo" on /api/user/push-subscriptions) to be deployed; see README.

## Do not change without asking

- The URL scheme `background-agents://`. The server's sign-in redirect uses it.
- The bundle identifiers (`dev.tushdev.backgroundagents`) and the Expo slug. They tie the app to its EAS project and, later, to the app stores.
- `EXPO_PUBLIC_SERVER_URL` handling. It comes from the EAS build environment and can also be typed on the sign-in screen.

## Checks and dependencies

```bash
npm run typecheck && npm test && npx expo lint
```

- All three must pass before a task is done. Tests are `node:test` files in `tests/` for the pure logic.
- After changing dependencies, run `npx expo install --check`. If it reports packages from the wrong SDK, `node_modules` is stale: delete it and run `npm install` first. Don't use `--force` or `--legacy-peer-deps`.
- iOS has never been built or run on a device. Don't claim iOS behavior works without testing it.

## Builds

```bash
eas build --platform android --profile preview        # APK, arm64 only (about half the size)
eas build --platform android --profile preview-universal  # APK for emulators and old 32-bit phones
eas build --platform ios --profile ios-simulator      # simulator build, no Apple account
```

A real iPhone build needs a paid Apple Developer account. The "iOS IPA (unsigned)" GitHub Actions workflow builds an unsigned `.ipa` for sideloading, and it has had build errors.

## Git commits and pull requests

- Never mention the AI agent in commit messages or PR descriptions. No `Co-Authored-By` lines, no session links, no "Generated with ..." footers.
- Commit as the repository owner:
  `git config user.name "Muturi David"` and
  `git config user.email "78159338+tushcmd@users.noreply.github.com"`
- Write a short summary line, then one short paragraph explaining why. No trailers.
- Make small, reviewable commits on a feature branch. Never commit to `main`.
- Push only when the owner explicitly asks.
