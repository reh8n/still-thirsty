import { readFileSync } from "node:fs";
import opentype from "opentype.js";

const INK = "#141826";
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
    `<path d="${rays(46, 97)}" fill="${SUN}" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>` +
    `<circle r="42" fill="${SUN}" stroke="${INK}" stroke-width="5"/>` +
    `<path d="${spiral(35)}" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/></svg>`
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
  const file = new URL("../node_modules/@fontsource/hanken-grotesk/files/hanken-grotesk-latin-600-normal.woff", import.meta.url);
  const buf = readFileSync(file);
  const font = opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
  // Outlined text looks the same on every site, whatever fonts it has.
  const size = 15;
  const draw = (text, x) => font.getPath(text, x, 27.2, size).commands;
  const split = Math.round(46 + font.getAdvanceWidth(badgeText, size) + 13);
  const width = Math.round(split + font.getAdvanceWidth(actionText, size) + 30);
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="44" viewBox="0 0 ${width} 44">` +
    `<rect x="1" y="1" width="${width - 2}" height="42" rx="10" fill="${CREAM}"/>` +
    `<path d="M${split} 1H${width - 11}a10 10 0 0 1 10 10V33a10 10 0 0 1-10 10H${split}Z" fill="${SUN}"/>` +
    `<g transform="translate(24 22)"><path d="${rays(7.5, 16, 12)}" fill="#f0b400"/>` +
    `<circle r="6.8" fill="${SUN}" stroke="${INK}" stroke-width="1.5"/>` +
    `<path d="${spiral(5.4, 2, 18)}" fill="none" stroke="${INK}" stroke-width="1.2" stroke-linecap="round"/></g>` +
    `<path transform="scale(.1)" d="${compact(draw(badgeText, 46))}${compact(draw(actionText, split + 14))}" fill="${INK}"/>` +
    `<rect x=".75" y=".75" width="${width - 1.5}" height="42.5" rx="10.25" fill="none" stroke="${INK}" stroke-width="1.5"/></svg>`;
  return { svg, width, height: 44 };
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
