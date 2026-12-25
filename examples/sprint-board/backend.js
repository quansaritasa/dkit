// backend.js: a stand-in for the original server, behind the two calls every dkit host has. Swap it for Go, Electron or Tauri
// by deleting the setTransport line in app.js. The routes are the port's backend contract:
//   board/load {}            -> { groups, notices, totals }
//   task/get { id }          -> task with its comments
//   task/update { id, ... }  -> task
//   sprint/push { id }       -> { pushed }
const T = (id, title, x = {}) => ({ id, title, hours: null, priority: "Medium", assignee: "Grace Hopper", status: "In Development", spent: null, pct: null, ...x });
const L = (id, title, hours) => T(id, title, { hours, assignee: null, status: null, draft: true });

const groups = [
  { id: "s1", name: "Foundations", count: 1, late: 1, dates: "09-01 – 09-15", done: 2, hours: 2, spent: 81, pct: 4050, push: true,
    tasks: [T("14", "test", { hours: 2, status: "Backlog", spent: 11, pct: 550 })] },
  { id: "s3", name: "Demo Sprint 3a", count: 8, late: 8, dates: "10-01 – 10-15", done: 0, hours: null, spent: null, pct: 0,
    tasks: [T("31", "UI — Health view: load against capacity"), T("32", "BE — Velocity, SPI and CPI from the worklog cache"), T("34", "UI — Filters by epic, component, sprint, status and assignee"),
      T("35", "UI — Problem flags the app spots by itself"), T("36", "BE — Search narrows the grid and shows a hit count"), T("37", "QA — Verify the health figures against a spreadsheet"),
      T("38", "UI — Excel export of every sprint and the backlog"), T("39", "BE — Export keeps the tasks still in backlog")] },
  { id: "s4", name: "Demo Sprint 4", count: 18, late: 18, dates: "10-16 – 10-31", done: 7, hours: 6, spent: 23, pct: 383, push: true, closed: true, tasks: [] },
  { id: "backlog", name: "Backlog", hours: 30,
    tasks: [L("L1", "UI — Keyboard shortcut reference in Settings", 4), L("L2", "UI — Release notes popup after an update", 6), L("L3", "UI — A guided tour for a first launch", 12),
      L("L4", "BE — Restore the demo project from Settings", 4), L("L5", "DevOps — Cache the build download in CI", 4)] },
];
const notices = [
  { text: "24 no estimate", tone: "warn" }, { text: "1 sprint mismatch", tone: "warn" },
  { text: "1 sprint(s) behind Jira", action: "Pull" }, { text: "2 sprint(s), 6 new", action: "Send to Jira" }, { text: "Worklogs 99 days old", action: "Update" },
];
const totals = { hours: 38, spent: 104, lines: [
  ["Plan", "38h all · 8h planned 21% · 30h unplanned 79%"], ["Jira", "8h estimate · 104h spent 1300% · -96h left -1200%"], ["Sprints", "0h remaining 0 sprints · 8h closed 5 sprints"]] };
const comments = [
  { by: "Grace Hopper", when: "13 hours ago", text: "dks kwel kdcm @Grace Hopper" }, { by: "Grace Hopper", when: "37 days ago", edited: true, text: "test", photo: true },
  { by: "Grace Hopper", when: "37 days ago", edited: true, text: "test", photo: true }, { by: "Grace Hopper", when: "46 days ago", text: "test" }, { by: "Grace Hopper", when: "50 days ago", edited: true, text: "test" },
];

const find = (id) => {
  const t = groups.flatMap((g) => g.tasks).find((x) => x.id === id);
  if (!t) throw new Error("No task " + id);
  return t;
};
const full = (t) => ({ ...t, epic: "DEMOP-9", key: t.draft ? t.id : "DEMOP-" + t.id, reporter: "Grace Hopper", release: "Unreleased", component: "Web Client", sprint: groups.find((g) => g.tasks.includes(t)).name,
  created: "2026-10-15 21:35", updated: "2026-12-24 21:59", comments: t.id === "31" ? comments : [],
  about: `Demo ticket for “${t.title.replace(/^\w+ — /, "")}”. Part of the Reporting epic. Nothing here is real: the DEMOP project ships inside the app so a first launch has something to look at.` });

const routes = {
  "board/load": () => ({ groups, notices, totals }),
  "task/get": ({ id }) => full(find(id)),
  "task/update": ({ id, ...change }) => full(Object.assign(find(id), change)),
  "sprint/push": ({ id }) => ({ pushed: id === "all" ? 9 : 1 }),
};
export const backend = {
  name: "sprint-demo",
  call: async (method, args = {}) => {
    if (!routes[method]) throw new Error("not ported: " + method);
    return structuredClone(routes[method](args));
  },
};
