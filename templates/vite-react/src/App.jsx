import { useEffect, useRef, useState } from "react";
import * as kit from "@quansaritasa/dkit";
import { useKit } from "./useKit.js";

// Three ways dkit meets React:
//  1. CSS classes     -> className="k-btn k-btn-primary"
//  2. Event delegation -> kit.js handles .k-tabs / .k-seg / toggles on its own; React owns the state (see Tabs)
//  3. Builders         -> kit.theme.button(), kit.combobox() ... through useKit()
const STATUSES = ["new", "done"];

// kit.js fires a native CustomEvent "change" on .k-tabs. React's onChange does not see it: listen on the node.
function Tabs({ value, onChange }) {
  const ref = useRef(null);
  useEffect(() => {
    const node = ref.current, h = (e) => onChange(e.detail);
    node.addEventListener("change", h);
    return () => node.removeEventListener("change", h);
  }, [onChange]);
  return (
    <div className="k-tabs" role="tablist" ref={ref}>
      {["all", ...STATUSES].map((t) => (
        <button key={t} className="k-tab" role="tab" data-value={t} aria-selected={t === value} tabIndex={t === value ? 0 : -1}>{t}</button>
      ))}
    </div>
  );
}

export default function App() {
  const [items, setItems] = useState([]);
  const [text, setText] = useState("");
  const [filter, setFilter] = useState("all");
  const themeBtn = useKit(() => kit.theme.button());
  const pickerRef = useRef(null);
  const picker = useKit(() => {
    const el = kit.combobox({ options: STATUSES, value: null, placeholder: "Status…", onChange: (v) => setFilter(v ?? "all") });
    pickerRef.current = el;
    return el;
  });
  useEffect(() => { if (pickerRef.current) pickerRef.current.value = filter === "all" ? null : filter; }, [filter]);

  useEffect(() => { kit.call("items").then(setItems).catch((e) => kit.toast(e.message, "danger")); }, []);

  async function add(e) {
    e.preventDefault();
    if (text.trim() && !(await kit.confirm("Add “" + text + "”?", { ok: "Add" }))) return;
    try { setItems(await kit.call("items/add", { text })); setText(""); kit.toast("Added", "success"); }
    catch (err) { kit.toast(err.message, "danger"); }
  }

  const shown = items.filter((it) => filter === "all" || it.status === filter);
  return (
    <main className="wrap k-stack k-gap-3">
      <header className="k-row k-between"><h1>My App</h1><span ref={themeBtn} /></header>
      <form className="k-card k-pad k-row" onSubmit={add}>
        <input className="k-input k-grow" placeholder="New item…" autoComplete="off" value={text} onChange={(e) => setText(e.target.value)} />
        <button className="k-btn k-btn-primary">Add</button>
      </form>
      <div className="k-row k-between"><Tabs value={filter} onChange={setFilter} /><span ref={picker} /></div>
      <div className="k-card k-pad">
        {shown.map((it, idx) => (
          <div key={`${it.text}-${idx}`} className={kit.mods("k-item", kit.statusClass(it.status)) + " k-enter"}>
            <div className="k-row k-between">{it.text}<span ref={(n) => n && n.replaceChildren(kit.statusPill(it.status))} /></div>
          </div>
        ))}
      </div>
    </main>
  );
}
