// Mission Control page: runs the Flask app from app/ in the browser with Pyodide,
// then sends each request through bridge.py. No server is involved.
//
// To show a new endpoint, add it to ENDPOINTS below.

const PYODIDE_VERSION = "314.0.8";
const APP_DIR = "/home/pyodide/mission";

// One card per feature file.
//   fields:  [name, example value]. A {name} in the path takes that field, the others
//            become query parameters (send: "query", the default) or a JSON body (send: "body").
//   actions: the buttons. The first GET action is used to check whether the endpoint is built.
const ENDPOINTS = [
  {
    file: "health.py", title: "Health check", desc: "Checks that the app is running.",
    fields: [], actions: [{ method: "GET", path: "/health" }],
  },
  {
    file: "hello.py", title: "Hello", desc: "Says hello. The worked example.",
    fields: [["name", "Ada"]], actions: [{ method: "GET", path: "/api/hello" }],
  },
  {
    file: "planet_info.py", title: "Planet info", desc: "Gravity, orbit and distance from the Sun of one planet.",
    fields: [["name", "mars"]], actions: [{ method: "GET", path: "/api/planets/{name}" }],
  },
  {
    file: "weight.py", title: "Weight on a planet", desc: "What you would weigh on another planet.",
    fields: [["kg", "70"], ["planet", "mars"]], actions: [{ method: "GET", path: "/api/weight" }],
  },
  {
    file: "age.py", title: "Age on a planet", desc: "Your age in another planet's years.",
    fields: [["years", "30"], ["planet", "mars"]], actions: [{ method: "GET", path: "/api/age" }],
  },
  {
    file: "light_time.py", title: "Light travel time", desc: "How long light takes to travel a distance.",
    fields: [["km", "384400"]], actions: [{ method: "GET", path: "/api/light-time" }],
  },
  {
    file: "countdown.py", title: "Launch countdown", desc: "Days left until a launch date (YYYY-MM-DD).",
    fields: [["date", "2027-03-01"]], actions: [{ method: "GET", path: "/api/countdown" }],
  },
  {
    file: "convert.py", title: "Distance converter", desc: "Converts distances between km, au and ly.",
    fields: [["value", "1"], ["from", "au"], ["to", "km"]], actions: [{ method: "GET", path: "/api/convert" }],
  },
  {
    file: "mission_name.py", title: "Mission name", desc: "Generates a mission name. Same seed, same name.",
    fields: [["seed", "42"]], actions: [{ method: "GET", path: "/api/mission-name" }],
  },
  {
    file: "compare.py", title: "Compare planets", desc: "Distance between two orbits, and which planet is closer to the Sun.",
    fields: [["a", "earth"], ["b", "mars"]], actions: [{ method: "GET", path: "/api/compare" }],
  },
  {
    file: "crew.py", title: "Crew roster", desc: "Adds crew members and lists them. The list empties when you reload the page.",
    fields: [["name", "Ada"], ["role", "pilot"]],
    actions: [
      { label: "Add member", method: "POST", path: "/api/crew", send: "body" },
      { label: "List crew", method: "GET", path: "/api/crew", send: "none" },
    ],
  },
];

const REASONS = { 200: "OK", 201: "Created", 400: "Bad Request", 404: "Not Found", 405: "Method Not Allowed", 500: "Internal Server Error", 501: "Not Implemented" };
const NOT_BUILT = 501;

let callApi = null; // set once Python is ready: (method, url, body) -> {status, body}
const cards = [];

// ---------- small helpers ----------

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  node.append(...children);
  return node;
}

async function fetchOk(url) {
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return response;
}

function setBoot(message, isError = false) {
  const boot = document.getElementById("boot");
  boot.hidden = !message;
  boot.textContent = message;
  boot.classList.toggle("error", isError);
}

// ---------- requests ----------

function buildRequest(action, values) {
  const inPath = new Set();
  const path = action.path.replace(/\{(\w+)\}/g, (_, key) => {
    inPath.add(key);
    return encodeURIComponent(values[key] ?? "");
  });
  // Empty fields are left out, so you can try what happens when a parameter is missing.
  const rest = Object.entries(values).filter(([key, value]) => !inPath.has(key) && value !== "");
  const send = action.send ?? "query";

  if (send === "body") return { method: action.method, url: path, body: JSON.stringify(Object.fromEntries(rest)) };
  if (send === "query" && rest.length) return { method: action.method, url: `${path}?${new URLSearchParams(rest)}` };
  return { method: action.method, url: path };
}

function describe(request) {
  const line = el("span", {}, el("b", {}, request.method), ` ${request.url}`);
  if (request.body) line.append(`  ${request.body}`);
  return line;
}

// ---------- cards ----------

function renderCard(endpoint) {
  const badge = el("span", { class: "badge" }, "Checking…");
  const inputs = endpoint.fields.map(([name, value]) =>
    el("input", { name, value, autocomplete: "off", spellcheck: "false", "aria-label": name }));
  const buttons = endpoint.actions.map((action, index) =>
    el("button", { type: "submit", value: String(index), disabled: "" }, action.label ?? "Send"));
  const request = el("p", { class: "request" });
  const response = el("div", { class: "response", "aria-live": "polite" });

  const fields = el("div", { class: "fields" },
    ...endpoint.fields.map(([name], i) => el("label", {}, name, inputs[i])));
  const form = el("form", {}, ...(inputs.length ? [fields] : []), el("div", { class: "actions" }, ...buttons));

  const node = el("article", { class: "card", "data-state": "unknown" },
    el("div", { class: "card-head" }, el("h2", {}, endpoint.title), badge),
    el("p", { class: "desc" }, endpoint.desc),
    el("code", { class: "file" }, `app/features/${endpoint.file}`),
    form, request, response);

  const card = { endpoint, node, badge, inputs, buttons, request, response, current: 0 };
  const values = () => Object.fromEntries(inputs.map((input) => [input.name, input.value.trim()]));
  card.build = (index = card.current) => buildRequest(endpoint.actions[index], values());
  card.showRequest = () => request.replaceChildren(describe(card.build()));

  form.addEventListener("input", card.showRequest);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    card.current = Number(event.submitter?.value ?? 0);
    card.showRequest();
    send(card, card.build());
  });

  card.showRequest();
  return card;
}

function setState(card, status) {
  const built = status !== NOT_BUILT;
  card.node.dataset.state = built ? "live" : "todo";
  card.badge.textContent = built ? "Live" : "Not built yet";
  updateProgress();
}

function showResponse(card, result) {
  const kind = result.status < 400 ? "ok" : result.status < 500 ? "client" : "server";
  const body = typeof result.body === "string" ? result.body : JSON.stringify(result.body, null, 2);
  const parts = [
    el("span", { class: `status ${kind}` }, `${result.status} ${REASONS[result.status] ?? ""}`.trim()),
    el("pre", {}, body),
  ];
  if (result.status === NOT_BUILT) {
    parts.push(el("p", { class: "note" }, "Not built yet: this endpoint answers 501 until its Pull Request is merged into main."));
  }
  card.response.replaceChildren(...parts);
}

function send(card, request) {
  const result = callApi(request.method, request.url, request.body);
  showResponse(card, result);
  setState(card, result.status);
}

function updateProgress() {
  const checked = cards.filter((card) => card.node.dataset.state !== "unknown");
  const live = cards.filter((card) => card.node.dataset.state === "live").length;
  if (checked.length < cards.length) return;
  document.getElementById("progress-text").textContent = `${live} of ${cards.length} endpoints live`;
  document.getElementById("progress-bar").style.width = `${(100 * live) / cards.length}%`;
}

// Calls each endpoint once with its example values to see whether it is built yet.
function checkAll() {
  for (const card of cards) {
    const actions = card.endpoint.actions;
    const index = Math.max(0, actions.findIndex((action) => action.method === "GET"));
    const request = card.build(index);
    const result = callApi(request.method, request.url, request.body);
    if (result.status !== NOT_BUILT) {
      card.current = index; // so the request line matches the answer shown
      card.showRequest();
      showResponse(card, result);
    }
    setState(card, result.status);
  }
}

function showBuildInfo(build) {
  const repo = build.repository;
  if (repo) document.getElementById("repo-name").textContent = repo.split("/")[1];

  const commit = repo && !build.commit.includes(" ")
    ? el("a", { href: `https://github.com/${repo}/commit/${build.commit}` }, build.commit)
    : build.commit;
  const foot = document.getElementById("foot");
  foot.append("Built from commit ", commit, ` on ${build.built_at}. Python runs in your browser with Pyodide ${PYODIDE_VERSION}.`);
  if (repo) foot.append(" ", el("a", { href: `https://github.com/${repo}` }, "Source on GitHub"));
}

// ---------- start ----------

async function start() {
  const container = document.getElementById("cards");
  for (const endpoint of ENDPOINTS) {
    const card = renderCard(endpoint);
    cards.push(card);
    container.append(card.node);
  }

  let build;
  try {
    build = await (await fetchOk("build.json")).json();
  } catch {
    setBoot("build.json is missing. Build the page with `python site/build.py`, then serve the _site folder.", true);
    return;
  }
  showBuildInfo(build);

  try {
    setBoot("Loading Python in your browser. The first visit takes a few seconds…");
    const { loadPyodide } = await import(`https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/pyodide.mjs`);
    const pyodide = await loadPyodide();

    setBoot(`Installing ${build.packages.join(", ")}…`);
    await pyodide.loadPackage("micropip");
    await pyodide.pyimport("micropip").install(build.packages);

    setBoot(`Loading the app from commit ${build.commit}…`);
    const archive = await (await fetchOk(`app.zip?v=${encodeURIComponent(build.commit)}`)).arrayBuffer();
    pyodide.unpackArchive(archive, "zip", { extractDir: APP_DIR });
    pyodide.runPython(`import sys; sys.path.insert(0, ${JSON.stringify(APP_DIR)})`);
    const bridge = pyodide.pyimport("bridge");
    callApi = (method, url, body) => JSON.parse(bridge.call(method, url, body));
  } catch (error) {
    console.error(error);
    setBoot(`Python could not start: ${error.message}`, true);
    return;
  }

  setBoot("");
  checkAll();
  for (const card of cards) for (const button of card.buttons) button.disabled = false;
}

start();
