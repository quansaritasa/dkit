// setform.js — the root of the settings pane, shared by kit.settings (window.js) and its search view (settingssearch.js).
import { el } from "../../base/dom.js";

// setForm(gap, ...kids) -> the settings pane root: a real <form> so groups (fieldsets) and rows (labels + controls) sit in one,
// while Enter in a field never submits or reloads. Settings apply on change, so there is nothing to submit.
export const setForm = (gap, ...kids) => el("form", { className: "k-stack k-set-form " + gap, noValidate: true, onsubmit: (e) => e.preventDefault() }, ...kids);
