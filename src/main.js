const track = document.querySelector(".track");
const views = [...document.querySelectorAll(".view")];
const onward = document.querySelector(".onward");
const field = document.querySelector("#snippet");
const status = document.querySelector(".status");
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const touch = matchMedia("(pointer: coarse)");

/* ---- Moving sideways ---- */

const last = views.length - 1;
const nearest = () => Math.round(track.scrollLeft / track.clientWidth);
const go = (i) =>
  track.scrollTo({
    left: Math.max(0, Math.min(last, i)) * track.clientWidth,
    behavior: calm.matches ? "auto" : "smooth",
  });

let settle;
function paint() {
  const range = track.scrollWidth - track.clientWidth;
  const p = range > 0 ? Math.max(0, Math.min(1, track.scrollLeft / range)) : 0;
  document.documentElement.style.setProperty("--p", p.toFixed(4));
  const atEnd = nearest() === last;
  onward.classList.toggle("back", atEnd);
  onward.setAttribute("aria-label", atEnd ? "Back to the start" : "Next");
}

track.addEventListener("scroll", () => {
  requestAnimationFrame(paint);
  // Touch screens snap by themselves. Elsewhere, ease to the closest view once scrolling stops.
  clearTimeout(settle);
  if (!touch.matches) settle = setTimeout(() => go(nearest()), 160);
}, { passive: true });

// An ordinary mouse wheel moves the scene sideways too.
addEventListener("wheel", (e) => {
  if (e.ctrlKey || e.target.closest("textarea") || Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return;
  e.preventDefault();
  const unit = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? track.clientWidth : 1;
  track.scrollLeft += e.deltaY * unit;
}, { passive: false });

addEventListener("keydown", (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest("textarea")) return;
  if (e.key === " " && e.target.closest("button, a")) return;
  const to = {
    ArrowRight: nearest() + 1, ArrowDown: nearest() + 1, PageDown: nearest() + 1, " ": nearest() + 1,
    ArrowLeft: nearest() - 1, ArrowUp: nearest() - 1, PageUp: nearest() - 1,
    Home: 0, End: last,
  }[e.key];
  if (to === undefined) return;
  e.preventDefault();
  go(to);
});

onward.addEventListener("click", () => go(nearest() === last ? 0 : nearest() + 1));

let current = 0;
track.addEventListener("scroll", () => { current = nearest(); }, { passive: true });
addEventListener("resize", () => {
  track.scrollLeft = current * track.clientWidth;
  paint();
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
    field.focus();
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
