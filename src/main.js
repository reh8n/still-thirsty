const field = document.querySelector("#snippet");
const status = document.querySelector(".status");
const stage = document.querySelector("[data-stage]");
let timer;

async function copy(button) {
  let ok = true;
  try {
    await navigator.clipboard.writeText(field.value);
  } catch {
    ok = false;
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
document.querySelectorAll('input[name="stage"]').forEach((input) => {
  if (input.checked) stage.dataset.stage = input.value;
  input.addEventListener("change", () => (stage.dataset.stage = input.value));
});
