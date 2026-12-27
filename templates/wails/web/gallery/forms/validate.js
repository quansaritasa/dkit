// Form check for the demo pages, on the browser's own constraint validation: marks bad fields aria-invalid,
// shows the field's .k-field-error (its own text with data-text, else the browser's message), focuses the first and says how many in the status.
// data-match="name" on an input requires the same value as the named field (password confirmation).
export function validate(form, status) {
  const fields = [...form.querySelectorAll("input, select, textarea")].filter((i) => i.willValidate);
  const check = (input) => {
    const other = input.dataset.match && form.elements[input.dataset.match];
    input.setCustomValidity(other && input.value !== other.value ? "The passwords do not match." : "");
    const ok = input.checkValidity();
    if (ok) input.removeAttribute("aria-invalid"); else input.setAttribute("aria-invalid", "true");
    const err = input.closest(".k-field")?.querySelector(".k-field-error");
    if (err) { err.hidden = ok; if (!ok && !("text" in err.dataset)) err.textContent = input.validationMessage; err.title = ok ? "" : err.textContent; }
    return ok;
  };
  const say = (text) => { if (status) status.textContent = text; };
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const bad = fields.filter((i) => !check(i));
    if (bad.length) { bad[0].focus(); say(`${bad.length} field${bad.length > 1 ? "s need" : " needs"} attention`); return; }
    say("Saved (demo: nothing was sent)");
    form.dispatchEvent(new CustomEvent("valid"));
  });
  form.addEventListener("input", (e) => { if (e.target.hasAttribute("aria-invalid")) check(e.target); });
  form.addEventListener("reset", () => {
    fields.forEach((i) => i.removeAttribute("aria-invalid"));
    form.querySelectorAll(".k-field-error").forEach((x) => { x.hidden = true; });
    say("");
  });
}
