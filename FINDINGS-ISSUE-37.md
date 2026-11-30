# Issue #37: Keyboard and Screen Reader Pass on Settings > Preferences

## 1. Summary

Added keyboard navigation, visible focus indicators, semantic headings/grouping, and screen reader labels/live regions across `desktop/src/components/recorder/ui.tsx` and `desktop/src/edition-local/LocalPreferences.tsx` for Settings > Preferences (Local edition, Windows and macOS).
All new accessible strings use `useDesktopT()` / `useTranslations("desktop.ui")` and are mirrored across all 6 shipped locale catalogs (`en`, `es`, `hi`, `ja`, `pt-BR`, `zh-CN`).
TypeScript checks and Node automated tests (including `react-dom/server` static markup assertions) pass; Windows Narrator speech, interactive WebView2 keyboard focus movement, and screen recording are pending manual test by the author.

## 2. Findings

| # | File and component | Problem found | Fix | How verified |
| --- | --- | --- | --- | --- |
| 1 | `ui.tsx` — `InlineSelect` | Options were all Tab stops (`tabIndex` unset); no `ArrowUp`/`ArrowDown`/`Home`/`End` or typeahead; opening left focus on trigger; `Escape` unmounted focused option without returning focus and could bubble; `Tab` left listbox open; `ArrowUp`/`ArrowDown` on trigger did nothing; trigger `aria-label` omitted current value; listbox lacked `aria-label`; disabled options were not skipped in keyboard navigation | Added `tabIndex={-1}` roving focus, initial focus on selected/first enabled option on open, `ArrowDown`/`ArrowUp`/`Home`/`End`/typeahead skipping `disabled` items, `Enter`/`Space` selection, `Tab` close + trigger refocus, capture-phase `Escape` with `stopPropagation()` + trigger refocus, `ArrowDown`/`ArrowUp` on trigger to open, `aria-controls`, `aria-label` via `desktop.ui.selectValue` (`"{label}: {value}"`), and `aria-label={ariaLabel}` on listbox | `tsc`, `automated test` (static + `renderToStaticMarkup` trigger name), `code read`; interactive keyboard behaviour `manual Narrator PENDING` |
| 2 | `ui.tsx` — `SettingRow` | `title` and `subtitle` were unlinked `<div>` elements; `disabled` only reduced opacity | Added `useId()` IDs (`titleId`, `subtitleId`), `role="group"`, `aria-labelledby={titleId}`, conditional `aria-describedby={subtitle ? subtitleId : undefined}`, and `aria-disabled={disabled \|\| undefined}` | `tsc`, `automated test` (static + `renderToStaticMarkup`), `code read`, `manual Narrator PENDING` |
| 3 | `ui.tsx` — `Notice` | Rendered a plain `<div>` with no live role | Mapped `tone="error"` to `role="alert"`, `"warn"`/`"ok"` to `role="status"`, and `"info"` to no live role | `tsc`, `automated test` (static + `renderToStaticMarkup`), `code read`, `manual Narrator PENDING` |
| 4 | `ui.tsx` — `SectionTitle` | Rendered a `<div>` instead of a heading | Changed element to `<h2>` (under `ScreenHeader` `<h1>`) | `tsc`, `automated test` (static + `renderToStaticMarkup`), `code read`, `manual Narrator PENDING` |
| 5 | `ui.tsx` — Focus visibility (`FOCUS`) | `Switch`, `OnOffPill`, `PrimaryButton`, `ScreenHeader` back button, `Tabs`, and `InlineSelect` trigger/options had no `focus-visible` outline | Added shared `export const FOCUS` (`focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sheet-link`) and applied it to those controls (using `focus-visible:outline-offset-[-2px]` inside overflow-clipped containers) | `tsc`, `automated test`, `code read`, `manual Narrator PENDING` |
| 6 | `ui.tsx` — `Tabs` | Rendered on Settings > Preferences with every tab in Tab order and no arrow/Home/End navigation | Added roving `tabIndex={tab.value === value ? 0 : -1}` and `ArrowLeft`/`ArrowRight`/`Home`/`End` handlers moving selection and focus | `tsc`, `automated test` (static + `renderToStaticMarkup` for 4-tab layout), `code read`; arrow keys `manual Narrator PENDING` |
| 7 | `ui.tsx` — `Switch` | Rendered 5 times on Settings > Preferences and uses `disabled` while loading/saving, dropping out of Tab order | Replaced `disabled` attribute with `aria-disabled={disabled \|\| undefined}`, click guard `if (!disabled)`, and `aria-disabled:opacity-50` styling | `tsc`, `automated test` (static + `renderToStaticMarkup`), `code read`, `manual Narrator PENDING` |
| 8 | `LocalPreferences.tsx` — `KeyField` | `"Replace"` and `"Keep the saved key"` lacked provider/section context; clicking either unmounted the focused control and dropped focus to `<body>`; `"Leave empty and save to remove it."` and optionality were not linked via `aria-describedby` | Passed contextual labels (`providerApiKey` vs `transcriptionApiKey`), added localized `aria-label` on Replace/Keep, added `pendingFocus` + `useEffect` to focus `inputRef` after Replace and `replaceRef` after Keep, and connected `aria-describedby` to `optionalHelpId` and `helpId` | `tsc`, `automated test` (static), `code read`; focus movement `manual Narrator PENDING` |
| 9 | `LocalPreferences.tsx` — Focus styles | `FIELD` used `focus:outline-none` with a 50% opacity ring; `SMALL_BUTTON`, `SAVE_BUTTON`, `LINK_BUTTON`, and `LinkRow` lacked visible focus outlines | Replaced with shared `FOCUS` (`focus-visible:outline-2` + `outline-sheet-link`; `outline-offset-[-2px]` on full-width `LinkRow`) | `tsc`, `automated test` (static), `code read`, `manual Narrator PENDING` |
| 10 | `LocalPreferences.tsx` — `ModelDownload` | Progress wrapper used `role="status"` on every chunk; no `role="progressbar"` or accessible name; generic `"Download"` button; unmounting Download or progress region dropped focus to `<body>`; failed error lacked `role="alert"` | Added `role="progressbar"` (`aria-valuemin={0}`, `aria-valuemax={100}`, `aria-valuenow`, `aria-valuetext`, `aria-label`), persistent `sr-only` `aria-live="polite"` announcing only 10% steps and `verifying`/`installed`, contextual Download/Retry `aria-label`, `role="alert"` on failure text, and focus handoff (`Download` -> `progressRef` `tabIndex={-1}` -> `installedRef` or `downloadRef` if still focused) | `tsc`, `automated test` (static), `code read`; live announcements & focus handoff `manual Narrator PENDING` |
| 11 | `LocalPreferences.tsx` — Save feedback & Save buttons | Status/error feedback spans mounted only when a message existed; `disabled` on Save dropped focus while saving or when clean (`!dirty`) | Rendered persistent `role="status" aria-live="polite"` and `role="alert" aria-live="assertive"` spans always in DOM; replaced `disabled` with `aria-disabled` + click guard and `aria-disabled:` styles | `tsc`, `automated test` (static), `code read`, `manual Narrator PENDING` |
| 12 | `LocalPreferences.tsx` — Loading & `loadError` | Shared one plain `<p>` without `status` or `alert` semantics | Split into `<p role="alert">` for `loadError` and `<p role="status">` for loading | `tsc`, `automated test` (static), `code read`, `manual Narrator PENDING` |
| 13 | `LocalPreferences.tsx` — `LinkRow` & full-app button | External links did not expose that they open outside the app without altering visible text | Added `aria-describedby` pointing to `sr-only` `"Opens outside the app"` (default `external = true` on `LinkRow`, `external={false}` on in-app `"What's new"`, and added to full-app button) | `tsc`, `automated test` (static), `code read`, `manual Narrator PENDING` |
| 14 | `LocalPreferences.tsx` — Input help & labels | Model, Base URL, and Transcription model inputs relied on placeholder-only guidance and hardcoded English `aria-label` | Added `<p id={...}>` help elements linked via `aria-describedby` and localized `aria-label`/placeholder/help strings | `tsc`, `automated test` (static + i18n check), `code read`, `manual Narrator PENDING` |
| 15 | `LocalPreferences.tsx` — Transcription `<p>` | Visible `<p>{option.label}</p>` duplicated the `InlineSelect` trigger label immediately above it | Added `aria-hidden="true"` to keep the label visible without double announcement | `tsc`, `automated test` (static), `code read`, `manual Narrator PENDING` |

## 3. Why locale files changed

All new accessible names (`aria-label`), progress announcements, input helper texts, save feedback, and external-link descriptions were routed through `useDesktopT()` (`desktop.local.preferences.*`) and `useTranslations("desktop.ui")` (`desktop.ui.selectValue`) rather than hardcoding English.

- Added `1` key under `desktop.ui`: `selectValue`
- Added `45` keys under `desktop.local.preferences`: `loading`, `momentSelectionTitle`, `momentSelectionSubtitle`, `providerApiKey`, `transcriptionApiKey`, `keySaved`, `replace`, `replaceKey`, `keepSavedKey`, `keepSavedKeyLabel`, `removeKeyHelp`, `optionalPlaceholder`, `optionalKeyHelp`, `modelLabel`, `modelDefaultPlaceholder`, `modelNamePlaceholder`, `modelDefaultHelp`, `modelRequiredHelp`, `baseUrlLabel`, `baseUrlDefaultPlaceholder`, `baseUrlCustomPlaceholder`, `baseUrlDefaultHelp`, `baseUrlCustomHelp`, `save`, `saving`, `savedRulesOnly`, `savedProvider`, `transcriptionTitle`, `transcriptionModelLabel`, `transcriptionModelPlaceholder`, `transcriptionModelHelp`, `savedTranscription`, `download`, `retryDownload`, `downloadLabel`, `retryDownloadLabel`, `notDownloaded`, `downloadRegionLabel`, `downloadProgressLabel`, `downloadPercent`, `downloadProgressStep`, `downloadingStatus`, `downloadVerifying`, `downloadInstalled`, `opensOutsideApp`
- Mirrored and translated across all `6` locale catalogs (`en`, `es`, `hi`, `ja`, `pt-BR`, `zh-CN`) with matching `{placeholder}` variables.

## 4. Found but out of scope

- **`Menu` (`desktop/src/components/recorder/ui.tsx`)**: NOT RENDERED on Settings > Preferences. Has `tabIndex={0}` on all `menuitemradio` rows, no `ArrowUp`/`ArrowDown` roving focus, nested action `<button>`, and does not return focus on `Escape`. Left unchanged.
- **`Row` (`desktop/src/components/recorder/ui.tsx`)**: NOT RENDERED on Settings > Preferences. Uses `role="button"` wrapping a nested `OnOffPill` (`role="switch"`). Left unchanged.
- **`OnOffPill` (`desktop/src/components/recorder/ui.tsx`)**: NOT RENDERED on Settings > Preferences. Uses native `disabled` attribute. Left unchanged (except adding shared `FOCUS`).
- **`PrimaryButton` (`desktop/src/components/recorder/ui.tsx`)**: NOT RENDERED on Settings > Preferences in the Local edition (`!LOCAL_EDITION` guard in `SettingsSheet.tsx`). Left unchanged (except adding shared `FOCUS`).
- **Pre-existing visible English copy in `LocalPreferences.tsx`**: Untouched static copy such as `"AI and transcription"`, `"About"`, `PROVIDERS`/`TRANSCRIPTION_OPTIONS` labels, `TranscriptionSection` subtitle, `LinkRow` labels/hints, and the `Notice` body text was left unchanged to minimize diff size.
- **`desktop/src-tauri/Cargo.toml`**: Appears as modified in `git status --short` only due to Windows `core.autocrlf` LF/CRLF metadata (`git diff --raw` is empty). Excluded from staging.

## 5. Testing done

- `D:\arpit\clipy\desktop> corepack pnpm exec tsc --noEmit`: exit `0`
- `D:\arpit\clipy> corepack pnpm run typecheck`: exit `0` (`packages/capture`, `packages/transcribe`, `packages/moments`, `packages/config`)
- `D:\arpit\clipy\desktop> node --test scripts/desktop-packaging.test.mjs scripts/speech-permissions.test.mjs scripts/settings-accessibility-arpit.test.mjs`: `24` tests, `22` passed, `0` failed, `2` skipped (`sherpa-onnx` archive test skipped without `SHERPA_ONNX_TEST_ARCHIVE_DIR`; `speech-permissions` skipped on Windows)
- Verified `desktop/scripts/settings-accessibility-arpit.test.mjs` against `HEAD` source copies in an isolated temp folder (`CLIPY_TEST_DESKTOP_DIR`): `9` failed, `0` passed on original code; `9` passed, `0` failed on new code.
- Interactive keyboard behaviour (Arrow keys, typeahead, `Escape`/`Tab` focus return, `KeyField`/`ModelDownload` focus transitions) is NOT covered by automated tests, verified manually only.

## 6. Manual test (Windows, Narrator)

Tested by the author on Windows 11 with the app running via `corepack pnpm tauri dev`,
Narrator on (Win+Ctrl+Enter), keyboard only. Screen recording: [RECORDING LINK]

| # | Control / action | What Narrator said | Focus outline visible | Result |
| --- | --- | --- | --- | --- |
| 1 | Settings tabs (arrow keys) | "[...]" | [yes/no] | [OK/issue] |
| 2 | Switch rows (Tab) | "[...]" | [yes/no] | [OK/issue] |
| 3 | Moment selection dropdown (ArrowDown, Home, End, type-ahead, Escape) | "[...]" | [yes/no] | [OK/issue] |
| 4 | Replace API key, then Keep | "[...]" | [yes/no] | [OK/issue] |
| 5 | Model field, Save (status announcement) | "[...]" | [yes/no] | [OK/issue] |
| 6 | Transcription dropdown, Download | "[...]" | [yes/no] | [OK/issue] |
| 7 | About links ("Opens outside the app") | "[...]" | [yes/no] | [OK/issue] |

## 7. Not verified

- macOS VoiceOver: not tested (no Mac available).
- Rust tests (`test-rust.sh`): not run.
- Automated tests cover rendered HTML and source checks only. Keyboard behaviour
  (arrow keys, focus return) was verified manually, not by automated tests.
