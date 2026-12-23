const track = document.querySelector(".track");
const views = [...document.querySelectorAll(".view")];
const onward = document.querySelector(".onward");
const field = document.querySelector("#snippet");
const status = document.querySelector(".status");
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const touch = matchMedia("(pointer: coarse)");

/* ---- Moving sideways ----
   Positions are in pages: 0 is the first, `last` is the final one. A spring pulls the scene to
   `target`, which is always a whole page, so it can never come to rest in between. Harder
   scrolling tightens the spring and adds speed, so a flick arrives sooner. */

const last = views.length - 1;
const SOFT = 8; // spring strength for a slow scroll
const TIGHT = 20; // and for the hardest flick
const GESTURE_GAP = 140; // ms of quiet that ends one scroll gesture

let x = 0;
let speed = 0;
let pull = SOFT;
let target = 0;
let frame = 0;
let before = 0;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function paint() {
  const root = document.documentElement.style;
  root.setProperty("--p", clamp(x / last, 0, 1).toFixed(4));
  root.setProperty("--sun", (x / last).toFixed(4));
  const atEnd = target === last;
  onward.classList.toggle("back", atEnd);
  onward.setAttribute("aria-label", atEnd ? "Back to the start" : "Next");
}

function place() {
  track.scrollLeft = clamp(x, 0, last) * track.clientWidth;
  paint();
}

function stop() {
  cancelAnimationFrame(frame);
  frame = 0;
  speed = 0;
  track.style.scrollSnapType = "";
}

function tick(now) {
  let left = Math.min(0.05, (now - before) / 1000);
  before = now;
  for (; left > 0; left -= 1 / 240) {
    const dt = Math.min(left, 1 / 240);
    speed += (pull * pull * (target - x) - 2 * pull * speed) * dt;
    x += speed * dt;
  }
  const arrived = Math.abs(target - x) < 0.0008 && Math.abs(speed) < 0.02;
  if (arrived) x = target;
  place();
  if (arrived) stop();
  else frame = requestAnimationFrame(tick);
}

function go(page) {
  target = clamp(page, 0, last);
  if (calm.matches) {
    x = target;
    stop();
    place();
    return;
  }
  if (frame || (x === target && !speed)) return paint();
  track.style.scrollSnapType = "none";
  pull = SOFT;
  before = performance.now();
  frame = requestAnimationFrame(tick);
}

// The page one step along, counting from where the scene is headed, or from where it is if turning back.
function step(way) {
  const ahead = Math.sign(target - x);
  go(ahead === -way ? (way > 0 ? Math.ceil(x) : Math.floor(x)) : target + way);
}

let wheelAt = -Infinity;
let wheelWay = 0;
let wheelSize = 0;
let flow = 0; // how much scrolling arrived lately
let steppedAt = -Infinity;

addEventListener("wheel", (e) => {
  if (e.ctrlKey || e.target.closest("textarea")) return;
  e.preventDefault();
  const raw = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
  if (!raw) return;
  const delta = raw * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? track.clientWidth : 1);
  const size = Math.abs(delta);
  const way = Math.sign(delta);
  const now = performance.now();

  // One gesture turns one page. A trackpad keeps sending ever smaller events after the fingers
  // lift, so within a gesture only a clear new push, or steady wheel clicks, count as another.
  const fresh = now - wheelAt > GESTURE_GAP || way !== wheelWay;
  const pushed = now - steppedAt > 450 && size >= 30 && (size > wheelSize * 1.5 || (size >= 100 && size === wheelSize));
  if (fresh || pushed) {
    step(way);
    steppedAt = now;
  }
  flow = (way === wheelWay ? flow * Math.exp((wheelAt - now) / 120) : 0) + size;
  wheelAt = now;
  wheelWay = way;
  wheelSize = size;

  if (!frame || Math.sign(target - x) !== way) return;
  pull = Math.max(pull, Math.min(TIGHT, SOFT + flow * 0.012));
  // This cap keeps the swing past a page to a few hundredths of its width.
  const cap = 1.5 * pull * Math.abs(target - x);
  if (Math.abs(speed) < cap) speed = clamp(speed + delta * 0.02, -cap, cap);
}, { passive: false });

// Fingers use the browser's own momentum and page snapping. The sun follows along.
track.addEventListener("touchstart", () => { if (frame) stop(); }, { passive: true });
track.addEventListener("scroll", () => {
  if (frame) return;
  x = track.scrollLeft / track.clientWidth;
  target = Math.round(x);
  paint();
  if (!touch.matches && Math.abs(target - x) > 0.002) go(target);
}, { passive: true });

addEventListener("keydown", (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest("textarea")) return;
  if (e.key === " " && e.target.closest("button, a")) return;
  const move = {
    ArrowRight: () => step(1), ArrowDown: () => step(1), PageDown: () => step(1), " ": () => step(e.shiftKey ? -1 : 1),
    ArrowLeft: () => step(-1), ArrowUp: () => step(-1), PageUp: () => step(-1),
    Home: () => go(0), End: () => go(last),
  }[e.key];
  if (!move) return;
  e.preventDefault();
  move();
});

// Tabbing to something on another page turns to that page.
track.addEventListener("focusin", (e) => {
  const page = views.findIndex((v) => v.contains(e.target));
  if (page >= 0 && page !== target) go(page);
});

onward.addEventListener("click", () => (target === last ? go(0) : step(1)));
addEventListener("resize", () => {
  if (!frame) x = target;
  place();
});
paint();

/* ---- Copying ---- */

let timer;
async function copy(button) {
  let ok = true;
  try {
    await navigator.clipboard.writeText(field.value);
  } catch {
    ok = false;
    field.hidden = false;
    field.focus({ preventScroll: true });
    field.select();
  }
  document.querySelectorAll("[data-copy]").forEach((b) => (b.textContent = "Copy the button"));
  button.textContent = ok ? "Copied. Now paste it" : "Copy the selected line";
  status.textContent = ok
    ? "Copied. Paste it into your site’s HTML."
    : "Your browser blocked copying. The line is selected, so copy it from there.";
  clearTimeout(timer);
  timer = setTimeout(() => {
    button.textContent = "Copy the button";
    status.textContent = "";
  }, 4000);
}
document.querySelectorAll("[data-copy]").forEach((b) => b.addEventListener("click", () => copy(b)));
