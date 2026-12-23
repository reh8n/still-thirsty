import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { config } from "../scripts/config.mjs";
import { snippet } from "../scripts/button.mjs";

const html = readFileSync(new URL("../site/index.html", import.meta.url), "utf8");
const code = snippet(config);

test("snippet is one line that goes straight to the charity", () => {
  assert.ok(!code.includes("\n"));
  assert.equal(code.match(/href="([^"]+)"/)[1], config.donateUrl);
  assert.equal(new URL(config.donateUrl).protocol, "https:");
  assert.match(code, /rel="noopener"/);
});

test("snippet pastes into HTML and JSX with nothing to host", () => {
  assert.doesNotMatch(code, /<script|style=|class=|[{}]/);
  assert.deepEqual([...code.matchAll(/<\/?(\w+)/g)].map((m) => m[1]), ["a", "img", "a"]);
  assert.match(code, /<img src="data:image\/svg\+xml,[^"<>#]+" alt="[^"]+" width="\d+" height="\d+" \/>/);
  assert.ok(code.length < 9000, `snippet is ${code.length} characters`);
});

test("button image decodes to complete SVG", () => {
  const svg = decodeURIComponent(code.match(/src="data:image\/svg\+xml,([^"]+)"/)[1]);
  assert.match(svg, /^<svg [^>]+>.*<\/svg>$/);
  assert.doesNotMatch(svg, /NaN|undefined/);
});

test("copied text matches the button shown on the page", () => {
  const shown = html.match(/<textarea[^>]*>([^<]*)<\/textarea>/)[1]
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
  assert.equal(shown, code);
  assert.equal(html.split(code).length - 1, 2);
});

test("page has no leftover placeholders and all local files exist", () => {
  assert.doesNotMatch(html, /\{\{/);
  for (const [, path] of html.matchAll(/(?:src|href)="(?!https?:|data:|#)([^"]+)"/g))
    assert.ok(existsSync(new URL(`../site/${path}`, import.meta.url)), path);
});

test("page is one sideways scene, not a long vertical one", () => {
  const css = readFileSync(new URL("../site/styles.css", import.meta.url), "utf8");
  assert.match(css, /html, body \{[^}]*overflow: hidden/);
  assert.match(css, /\.track \{[^}]*overflow: hidden/);
  assert.equal(html.match(/<section class="view/g).length, 3);
});

test("page says it is independent of the charity", () => {
  assert.match(html, /independent project/);
});
