import { readFileSync } from "node:fs";
import opentype from "opentype.js";

const INK = "#141826";
const BLUE = "#1f628a";
const CREAM = "#fff6df";
const SUN = "#ffc91f";

const n = (v) => String(Math.round(v * 10) / 10);

/** Wavy flame rays, as one path, centred on 0,0. */
export function rays(inner, outer, count = 14) {
  let d = "";
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 - Math.PI / 2;
    const len = (i % 2 ? 0.72 : 1) * (outer - inner);
    const w = inner * 0.2;
    const at = (t, side) => {
      const r = inner + len * t;
      return `${n(Math.cos(a) * r - Math.sin(a) * side)} ${n(Math.sin(a) * r + Math.cos(a) * side)}`;
    };
    d += `M${at(-0.1, -w)}C${at(0.35, -w * 0.1)} ${at(0.6, -w * 1.9)} ${at(1, w * 0.3)}`;
    d += `C${at(0.7, -w * 0.3)} ${at(0.45, w * 2)} ${at(-0.1, w)}Z`;
  }
  return d;
}

/** Hand-wobbled spiral, centred on 0,0. */
export function spiral(radius, turns = 2.4, steps = 26) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = t * turns * Math.PI * 2 + 0.6;
    const r = radius * t * (1 + 0.05 * Math.sin(i * 1.9));
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  let d = `M${n(pts[0][0])} ${n(pts[0][1])}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, y] = pts[i];
    const [x2, y2] = pts[i + 1];
    d += `Q${n(x)} ${n(y)} ${n((x + x2) / 2)} ${n((y + y2) / 2)}`;
  }
  return d;
}

export function sunSvg() {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-100 -100 200 200">` +
    `<path d="${rays(46, 97)}" fill="${SUN}" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>` +
    `<circle r="42" fill="${SUN}" stroke="${INK}" stroke-width="8"/>` +
    `<path d="${spiral(35)}" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/></svg>`
  );
}

/** Path data as relative whole numbers, in tenths of a pixel. Under half the size of absolute decimals. */
export function compact(commands) {
  let d = "";
  let cx = 0;
  let cy = 0;
  const q = (v) => Math.round(v * 10);
  const join = (nums) => nums.map((v, i) => (i && v >= 0 ? " " : "") + v).join("");
  for (const c of commands) {
    if (c.type === "Z") {
      d += "z";
      continue;
    }
    const [x, y] = [q(c.x), q(c.y)];
    if (c.type === "M") d += `M${join([x, y])}`;
    else if (c.type === "L") {
      if (x === cx && y === cy) continue;
      d += y === cy ? `h${x - cx}` : x === cx ? `v${y - cy}` : `l${join([x - cx, y - cy])}`;
    } else if (c.type === "Q") d += `q${join([q(c.x1) - cx, q(c.y1) - cy, x - cx, y - cy])}`;
    else d += `c${join([q(c.x1) - cx, q(c.y1) - cy, q(c.x2) - cx, q(c.y2) - cy, x - cx, y - cy])}`;
    [cx, cy] = [x, y];
  }
  return d;
}

export function buttonSvg({ badgeText, actionText }) {
  const file = new URL("../node_modules/@fontsource/archivo-black/files/archivo-black-latin-400-normal.woff", import.meta.url);
  const buf = readFileSync(file);
  const font = opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
  // Outlined text looks the same on every site, whatever fonts it has.
  const size = 15;
  const draw = (text, x) => font.getPath(text, x, 32.8, size).commands;
  const textW = font.getAdvanceWidth(badgeText, size);
  const actW = font.getAdvanceWidth(actionText, size);
  const split = Math.round(56 + textW + 13);
  const width = Math.round(split + actW + 30);
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="56" viewBox="0 0 ${width} 56">` +
    `<rect x="2" y="2" width="${width - 4}" height="52" rx="13" fill="${CREAM}"/>` +
    `<path d="M${split} 2H${width - 15}a13 13 0 0 1 13 13V41a13 13 0 0 1-13 13H${split}Z" fill="${SUN}"/>` +
    `<path d="M48 2H15A13 13 0 0 0 2 15V41A13 13 0 0 0 15 54H48Z" fill="${BLUE}"/>` +
    `<g transform="translate(25 28)"><path d="${rays(9.5, 21, 12)}" fill="${SUN}"/>` +
    `<circle r="8.6" fill="${SUN}" stroke="${INK}" stroke-width="2"/>` +
    `<path d="${spiral(7, 2, 18)}" fill="none" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/></g>` +
    `<path transform="scale(.1)" d="${compact(draw(badgeText, 58))}${compact(draw(actionText, split + 14))}" fill="${INK}"/>` +
    `<path d="M48 2V54M${split} 2V54" stroke="${INK}" stroke-width="2.5"/>` +
    `<rect x="2" y="2" width="${width - 4}" height="52" rx="13" fill="none" stroke="${INK}" stroke-width="3"/></svg>`;
  return { svg, width, height: 56 };
}

/** One line that is valid as plain HTML and as JSX: no style, class, script or raw markup. */
export function snippet(config) {
  const { svg, width, height } = buttonSvg(config);
  const uri =
    "data:image/svg+xml," +
    svg.replace(/"/g, "'").replace(/%/g, "%25").replace(/#/g, "%23").replace(/</g, "%3C").replace(/>/g, "%3E");
  const alt = `${config.badgeText}. ${config.actionText} to ${config.charity}.`;
  return (
    `<a href="${config.donateUrl}" target="_blank" rel="noopener">` +
    `<img src="${uri}" alt="${alt}" width="${width}" height="${height}" /></a>`
  );
}
