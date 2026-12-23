import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { config } from "./config.mjs";
import { snippet, sunSvg } from "./button.mjs";

const root = new URL("../", import.meta.url);
const at = (p) => new URL(p, root);
const escape = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

mkdirSync(at("site/art"), { recursive: true });
mkdirSync(at("site/fonts"), { recursive: true });

const code = snippet(config);
const values = {
  NAME: config.name,
  CHARITY: config.charity,
  DONATE_URL: config.donateUrl,
  BUTTON: code,
  SNIPPET: escape(code),
};
const html = readFileSync(at("src/index.html"), "utf8").replace(/\{\{(\w+)\}\}/g, (_, key) => {
  if (!(key in values)) throw new Error(`Unknown placeholder {{${key}}}`);
  return values[key];
});

writeFileSync(at("site/index.html"), html);
writeFileSync(at("site/art/sun.svg"), sunSvg());
for (const f of ["styles.css", "main.js"]) copyFileSync(at(`src/${f}`), at(`site/${f}`));
for (const weight of [400, 500, 600]) {
  const f = `hanken-grotesk-latin-${weight}-normal.woff2`;
  copyFileSync(at(`node_modules/@fontsource/hanken-grotesk/files/${f}`), at(`site/fonts/${f}`));
}

console.log(`Built site/ (snippet: ${code.length} characters)`);
