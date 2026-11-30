import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

// Note: Interactive keyboard behaviour (Arrow keys, typeahead, Escape/Tab focus
// return, KeyField/ModelDownload DOM focus transitions) cannot be executed
// without a DOM library; it is NOT covered by automated tests, verified manually only.

const ownDesktopDir = fileURLToPath(new URL("..", import.meta.url));
const desktopDir = process.env.CLIPY_TEST_DESKTOP_DIR ?? ownDesktopDir;
const uiSource = readFileSync(path.join(desktopDir, "src/components/recorder/ui.tsx"), "utf8");
const prefsSource = readFileSync(path.join(desktopDir, "src/edition-local/LocalPreferences.tsx"), "utf8");

function section(source, startMarker, endMarker) {
  const start = source.indexOf(startMarker);
  assert.notEqual(start, -1, `Missing marker: ${startMarker}`);
  if (!endMarker) return source.slice(start);
  const end = source.indexOf(endMarker, start + startMarker.length);
  assert.notEqual(end, -1, `Missing end marker: ${endMarker}`);
  return source.slice(start, end);
}

async function loadUiModule() {
  const { transformSync } = await import("esbuild");
  const React = (await import("react")).default;
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { IntlProvider } = await import("use-intl");
  const js = transformSync(uiSource, { loader: "tsx", jsx: "automatic", format: "esm" }).code
    .replace(/from\s+"react\/jsx-runtime"/g, `from ${JSON.stringify(import.meta.resolve("react/jsx-runtime"))}`)
    .replace(/from\s+"react"/g, `from ${JSON.stringify(import.meta.resolve("react"))}`)
    .replace(/from\s+"use-intl"/g, `from ${JSON.stringify(import.meta.resolve("use-intl"))}`);
  const ui = await import(`data:text/javascript;base64,${Buffer.from(js).toString("base64")}`);
  const en = JSON.parse(readFileSync(path.join(desktopDir, "src/vendor/i18n/messages/en/desktop.json"), "utf8"));
  const render = (node) =>
    renderToStaticMarkup(
      React.createElement(
        IntlProvider,
        { locale: "en", messages: { desktop: en }, timeZone: "UTC", onError: () => {} },
        node,
      ),
    );
  return { React, ui, render };
}

test("renderToStaticMarkup: Notice assigns alert for error, status for warn/ok, and no live role for info", async () => {
  const { React, ui, render } = await loadUiModule();
  assert.match(render(React.createElement(ui.Notice, { tone: "error" }, "E")), /^<div role="alert"/);
  assert.match(render(React.createElement(ui.Notice, { tone: "warn" }, "W")), /^<div role="status"/);
  assert.match(render(React.createElement(ui.Notice, { tone: "ok" }, "O")), /^<div role="status"/);
  const infoHtml = render(React.createElement(ui.Notice, { tone: "info" }, "I"));
  assert.doesNotMatch(infoHtml, /\brole=/);
});

test("renderToStaticMarkup: SectionTitle renders an h2 heading", async () => {
  const { React, ui, render } = await loadUiModule();
  const html = render(React.createElement(ui.SectionTitle, null, "About"));
  assert.match(html, /^<h2\b[^>]*>About<\/h2>$/);
});

test("renderToStaticMarkup: SettingRow links title and subtitle ids and sets aria-disabled", async () => {
  const { React, ui, render } = await loadUiModule();
  const html = render(
    React.createElement(ui.SettingRow, { title: "Moment selection", subtitle: "Rules or model", disabled: true }, "Body"),
  );
  const labelledBy = html.match(/aria-labelledby="([^"]+)"/)?.[1];
  const describedBy = html.match(/aria-describedby="([^"]+)"/)?.[1];
  assert.ok(labelledBy, "SettingRow must render aria-labelledby");
  assert.ok(describedBy, "SettingRow must render aria-describedby");
  assert.notEqual(labelledBy, describedBy);
  assert.ok(html.includes(`id="${labelledBy}"`), "aria-labelledby must match title element id");
  assert.ok(html.includes(`id="${describedBy}"`), "aria-describedby must match subtitle element id");
  assert.match(html, /\brole="group"/);
  assert.match(html, /\baria-disabled="true"/);

  const noSubtitleHtml = render(React.createElement(ui.SettingRow, { title: "Only title" }));
  assert.doesNotMatch(noSubtitleHtml, /\baria-describedby=/);
});

test("renderToStaticMarkup: InlineSelect trigger includes label and current value, Switch keeps aria-disabled, Tabs uses roving tabindex", async () => {
  const { React, ui, render } = await loadUiModule();
  const selectHtml = render(
    React.createElement(ui.InlineSelect, {
      value: "openai",
      ariaLabel: "Moment selection",
      onChange: () => {},
      items: [
        { value: "none", label: "Rules only" },
        { value: "openai", label: "OpenAI" },
      ],
    }),
  );
  assert.match(selectHtml, /aria-label="Moment selection: OpenAI"/);
  assert.match(selectHtml, /aria-haspopup="listbox"/);
  assert.match(selectHtml, /focus-visible:outline-2/);

  const switchHtml = render(
    React.createElement(ui.Switch, { checked: false, disabled: true, onChange: () => {}, label: "Show in Dock" }),
  );
  assert.match(switchHtml, /\brole="switch"/);
  assert.match(switchHtml, /\baria-disabled="true"/);
  assert.doesNotMatch(switchHtml, /\sdisabled(?:=|>|\s)/);

  const tabsHtml = render(
    React.createElement(ui.Tabs, {
      value: "preferences",
      onChange: () => {},
      tabs: [
        { value: "enhance", label: "Enhance" },
        { value: "video", label: "Video" },
        { value: "preferences", label: "Preferences" },
        { value: "extra", label: "Extra" },
      ],
    }),
  );
  const tabIndices = Array.from(tabsHtml.matchAll(/role="tab"[^>]*tabIndex="(-?\d+)"|tabIndex="(-?\d+)"[^>]*role="tab"/gi));
  assert.equal(tabIndices.length, 4);
  assert.match(tabsHtml, /aria-selected="true"[^>]*>Preferences<\/button>|tabIndex="0"[^>]*aria-selected="true"[^>]*>Preferences<\/button>/i);
});

test("InlineSelect implements roving focus, keyboard navigation, typeahead, and accessible names", () => {
  const block = section(uiSource, "export function InlineSelect", "export function PrimaryButton");
  assert.match(block, /tabIndex=\{-1\}/, "options must use roving tabIndex -1");
  assert.match(block, /role="listbox"[\s\S]*aria-label=\{ariaLabel\}/, "listbox must have aria-label");
  assert.match(block, /t\("selectValue",\s*\{\s*label:\s*ariaLabel,\s*value:\s*current\.label\s*\}\)/, "trigger must announce label and current value");
  for (const key of ["ArrowDown", "ArrowUp", "Home", "End", "Enter", '" "', "Escape", "Tab"]) {
    assert.ok(block.includes(key), `InlineSelect must handle ${key}`);
  }
  assert.match(block, /e\.stopPropagation\(\)/, "Escape must not bubble to SettingsSheet");
  assert.match(block, /triggerRef\.current\?\.focus\(\)/, "closing with keyboard must return focus to trigger");
  assert.match(block, /optionRefs\.current\[targetIdx\]\?\.focus\(\)/, "opening must move focus to selected or first enabled option");
  assert.match(block, /!items\[idx\]\?\.disabled|!item\.disabled/, "keyboard navigation must skip disabled options");
  assert.match(block, /\.startsWith\(/, "InlineSelect must support character typeahead");
});

test("shared FOCUS class covers interactive controls and Switch uses aria-disabled", () => {
  assert.match(uiSource, /export const FOCUS\s*=\s*"[^"]*focus-visible:outline-2[^"]*focus-visible:outline-sheet-link/);
  for (const fn of ["OnOffPill", "Switch", "ScreenHeader", "Tabs", "InlineSelect", "PrimaryButton"]) {
    const fnBlock = section(uiSource, `export function ${fn}`);
    assert.ok(fnBlock.includes("${FOCUS}"), `${fn} must apply FOCUS class`);
  }
  const switchBlock = section(uiSource, "export function Switch", "export function SettingRow");
  assert.match(switchBlock, /aria-disabled=\{disabled \|\| undefined\}/);
  assert.match(switchBlock, /if \(!disabled\) onChange\(!checked\)/);
});

test("KeyField manages focus between Replace and password input and avoids generic button names", () => {
  const block = section(prefsSource, "function KeyField", "function ModelProviderSection");
  assert.match(block, /replaceRef\s*=\s*useRef<HTMLButtonElement \| null>\(null\)/);
  assert.match(block, /inputRef\s*=\s*useRef<HTMLInputElement \| null>\(null\)/);
  assert.match(block, /pendingFocus\.current\s*=\s*"input"/);
  assert.match(block, /inputRef\.current\?\.focus\(\)/);
  assert.match(block, /pendingFocus\.current\s*=\s*"replace"/);
  assert.match(block, /replaceRef\.current\?\.focus\(\)/);
  assert.match(block, /aria-label=\{t\("local\.preferences\.key\.replaceLabel",\s*\{\s*label\s*\}\)\}/);
  assert.match(block, /aria-label=\{t\("local\.preferences\.key\.keepLabel",\s*\{\s*label\s*\}\)\}/);
  assert.match(block, /aria-describedby=\{describedBy\}/);
});

test("LocalPreferences keeps save buttons focusable, uses persistent live regions, accessible progress, and external link hints", () => {
  assert.doesNotMatch(prefsSource, /focus:outline-none/, "must not strip outline with focus:outline-none");
  assert.match(prefsSource, /aria-disabled=\{saving \|\| undefined\}/);
  assert.match(prefsSource, /aria-disabled=\{saving \|\| !dirty \|\| undefined\}/);
  assert.match(prefsSource, /role="status"\s+aria-live="polite"/);
  assert.match(prefsSource, /role="alert"\s+aria-live="assertive"/);

  const downloadBlock = section(prefsSource, "function ModelDownload", "function TranscriptionSection");
  assert.match(downloadBlock, /role="progressbar"/);
  assert.match(downloadBlock, /aria-valuemin=\{0\}/);
  assert.match(downloadBlock, /aria-valuemax=\{100\}/);
  assert.match(downloadBlock, /aria-valuenow=\{percent\}/);
  assert.match(downloadBlock, /Math\.floor\(percent \/ 10\) \* 10/);
  assert.match(downloadBlock, /<span role="alert"/);
  assert.match(downloadBlock, /tabIndex=\{-1\}/);

  assert.match(prefsSource, /<p aria-hidden="true"[^>]*>\{optionLabel\}<\/p>/);
  assert.match(prefsSource, /<p role="alert"[^>]*>\s*\{loadError\}\s*<\/p>/);
  assert.match(prefsSource, /<p role="status"[^>]*>\s*\{t\("local\.preferences\.loading"\)\}\s*<\/p>/);

  const linkRowBlock = section(prefsSource, "function LinkRow", "export function LocalPreferences");
  assert.match(linkRowBlock, /aria-describedby=\{external \? externalId : undefined\}/);
  assert.match(linkRowBlock, /local\.preferences\.opensOutsideApp/);
});

test("all locale desktop.json catalogs define every new ui and local.preferences key with matching placeholders", () => {
  const locales = ["en", "es", "hi", "ja", "pt-BR", "zh-CN"];
  const usedPrefsKeys = new Set(
    Array.from(prefsSource.matchAll(/t\("local\.preferences\.([a-zA-Z0-9_.]+)"/g), (m) => m[1]),
  );
  assert.ok(usedPrefsKeys.size > 0);
  const getPath = (obj, dot) => dot.split(".").reduce((o, k) => (o && typeof o === "object" ? o[k] : undefined), obj);
  const leafPaths = (obj, prefix = "") =>
    Object.entries(obj).flatMap(([k, v]) => {
      const next = prefix ? `${prefix}.${k}` : k;
      return v && typeof v === "object" ? leafPaths(v, next) : [next];
    });
  const placeholders = (text) => Array.from(text.matchAll(/\{([a-zA-Z0-9_]+)\}/g), (m) => m[1]).sort();

  const en = JSON.parse(readFileSync(path.join(desktopDir, "src/vendor/i18n/messages/en/desktop.json"), "utf8"));
  for (const key of usedPrefsKeys) {
    assert.equal(typeof getPath(en.local?.preferences, key), "string", `en missing local.preferences.${key}`);
  }
  assert.equal(typeof en.ui?.selectValue, "string", "en missing ui.selectValue");

  for (const locale of locales) {
    const data = JSON.parse(readFileSync(path.join(desktopDir, `src/vendor/i18n/messages/${locale}/desktop.json`), "utf8"));
    assert.deepEqual(placeholders(data.ui?.selectValue ?? ""), placeholders(en.ui.selectValue), `${locale} ui.selectValue placeholders`);
    for (const key of leafPaths(en.local.preferences)) {
      const value = getPath(data.local?.preferences, key);
      assert.equal(typeof value, "string", `${locale} missing local.preferences.${key}`);
      assert.notEqual(value.trim(), "", `${locale} empty local.preferences.${key}`);
      assert.deepEqual(placeholders(value), placeholders(getPath(en.local.preferences, key)), `${locale} placeholders for ${key}`);
    }
  }
});
