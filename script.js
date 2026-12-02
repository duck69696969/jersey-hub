const $ = s => document.querySelector(s);
const API = '/api/jerseys';
const MIN = 1, MAX = 999;
const SIZES = [
  ["20","Kids 20",10,18],["22","Kids 22",11,19],["24","Kids 24",12,20],["26","Kids 26",13,21],
  ["28","Kids 28",14,22],["30","Kids 30",15,23],["32","Kids 32",16,24],
  ["XS","XS (34)",17,25],["S","S (36)",18,26],["M","M (38)",19,27],["L","L (40)",20,28],
  ["XL","XL (42)",21,29],["2XL","2XL (44)",22,30],["3XL","3XL (46)",23,31]
];

let uid = null, claimed = new Map(), mine = null, busy = false, first = true, shown = false, picked = "", tab = 0, ready = false, pend = null;
let pollInterval = null;
const ranges = []; for (let s = MIN; s <= MAX;) { const e = Math.min(Math.floor(s / 100) * 100 + 99, MAX); ranges.push([s, e]); s = e + 1; }
const norm = s => s.normalize("NFKC").trim().replace(/\s+/g, " ").toUpperCase();
const clean = s => s.normalize("NFKC").trim().replace(/\s+/g, " ");
const sha = async s => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, "0")).join("");
const sizeOf = v => SIZES.find(s => s[0] === v);
const sizeLabel = v => (sizeOf(v) || [, v || "–"])[1];
$("#size").insertAdjacentHTML("beforeend", SIZES.map(s => `<option value="${s[0]}">${s[1]}</option>`).join(""));
const isFree = n => n >= MIN && n <= MAX && !claimed.has(String(n));
const freeIn = ([a, b]) => { let c = 0; for (let n = a; n <= b; n++) if (isFree(n)) c++; return c; };
const freeAll = () => { const r = []; for (let n = MIN; n <= MAX; n++) if (isFree(n)) r.push(n); return r; };
const LOCKED = "You already registered. Registration cannot be edited.";

let tt;
function toast(msg, bad) { const t = $("#toast"); t.textContent = msg; t.className = "show" + (bad ? " bad" : ""); clearTimeout(tt); tt = setTimeout(() => t.className = "", 4000); }
function setStatus(k, t) { $("#status").className = "pill " + k; $("#status span").textContent = t; }
function msg(id, text, cls) { const m = $(id); m.textContent = text; m.className = "fm " + (cls || ""); }

function renderGrid() {
  const [a, b] = ranges[tab], showC = $("#showC").checked, out = [];
  for (let n = a; n <= b; n++) {
    if (isFree(n)) out.push(`<button type="button" class="num${String(n) === picked ? " sel" : ""}" data-n="${n}" aria-label="Number ${n}">${n}</button>`);
    else if (showC) out.push(`<span class="num gone">${n}</span>`);
  }
  $("#grid").innerHTML = out.join("") || `<p class="lbl">${ready ? "Every number in this range is claimed." : "Loading live numbers…"}</p>`;
  $("#tabs").innerHTML = ranges.map((r, i) => { const f = freeIn(r); return `<button type="button" role="tab" class="tab${f ? "" : " empty"}" data-t="${i}" aria-selected="${i === tab}">${r[0]}–${r[1]}<small>${ready ? f + " free" : "…"}</small></button>`; }).join("");
}
function renderAll() {
  const free = freeAll().length;
  $("#sTotal").textContent = MAX - MIN + 1; $("#rng").textContent = `${MIN} to ${MAX}`;
  $("#sFree").textContent = ready ? free : "–"; $("#sTaken").textContent = ready ? claimed.size : "–";
  if (picked && !isFree(+picked) && ready && !mine && !busy) { toast(`JERSEY #${picked} IS NO LONGER AVAILABLE`, true); picked = ""; $("#num").value = ""; }
  renderGrid(); renderField();
}
function renderField() {
  const n = parseInt(picked, 10), jn = clean($("#jn").value), c = clean($("#cls").value), sz = sizeOf($("#size").value);
  if (!picked) msg("#eJ", `Enter a number from ${MIN} to ${MAX}.`);
  else if (n < MIN || n > MAX) msg("#eJ", `Numbers run from ${MIN} to ${MAX}.`, "bad");
  else if (!ready) msg("#eJ", "Checking…");
  else if (isFree(n)) msg("#eJ", `#${n} is available.`, "ok");
  else msg("#eJ", `#${n} is already claimed. Try another.`, "bad");
  msg("#eS", sz ? `Body width ${sz[2]}" · length ${sz[3]}" (±5%)` : "Not sure? Open the size chart.");
  $("#pN").textContent = jn.toUpperCase() || "JERSEY NAME"; $("#pJ").textContent = picked || "–"; $("#pC").textContent = c.toUpperCase() || "CLASS";
  $("#pS").textContent = sz ? "SIZE " + sz[0] : "SIZE –";
  $("#fs").disabled = !!mine; $("#lockMsg").hidden = !mine; if (mine) $("#lockMsg").textContent = `You registered jersey #${mine.number}. ${LOCKED}`;
  $("#btn").disabled = busy || !!mine || !uid;
  $("#btn").textContent = busy ? "REGISTERING…" : mine ? `YOU HAVE #${mine.number}` : n && isFree(n) ? `REGISTER JERSEY #${n}` : "REGISTER JERSEY";
}
function pick(n, scroll) {
  if (mine) return toast(LOCKED, true);
  picked = String(n); $("#num").value = picked;
  tab = Math.max(0, ranges.findIndex(([a, b]) => n >= a && n <= b));
  renderGrid(); renderField();
  if (scroll && matchMedia("(max-width:859px)").matches) $("#formCard").scrollIntoView({ behavior: "smooth" });
  if (scroll) $("#name").value ? $("#btn").focus({ preventScroll: true }) : $("#name").focus({ preventScroll: true });
}
$("#grid").onclick = e => { const b = e.target.closest("[data-n]"); if (b) pick(+b.dataset.n, true); };
$("#tabs").onclick = e => { const b = e.target.closest("[data-t]"); if (b) { tab = +b.dataset.t; renderGrid(); } };
$("#showC").onchange = renderGrid;
$("#num").oninput = e => {
  const v = e.target.value.replace(/\D/g, "").replace(/^0+/, "").slice(0, 3); e.target.value = v; picked = v;
  const n = +v; if (n >= MIN && n <= MAX) tab = ranges.findIndex(([a, b]) => n >= a && n <= b);
  renderGrid(); renderField();
};
$("#rand").onclick = () => { const f = freeAll(); f.length ? pick(f[Math.floor(Math.random() * f.length)], false) : toast("No numbers left", true); };
const errId = { "#name": "#eN", "#jn": "#eJN", "#cls": "#eC", "#size": "#eS" };
["#name", "#jn", "#cls"].forEach(s => $(s).addEventListener("input", () => { $(s).classList.remove("bad"); msg(errId[s], s === "#jn" ? "Printed on the back. Max 15 characters." : ""); renderField(); }));
$("#size").onchange = () => { $("#size").classList.remove("bad"); renderField(); };

const chart = open => { $("#chartM").hidden = !open; (open ? $("#chartX") : $("#chartB")).focus(); };
$("#chartB").onclick = () => chart(true); $("#chartX").onclick = () => chart(false);
$("#chartM").onclick = e => { if (e.target.id === "chartM") chart(false); };

const closeConfirm = () => { $("#conf").hidden = true; pend = null; };
function openConfirm(p) {
  pend = p; $("#cNum").textContent = "#" + p.n; $("#cN").textContent = p.name; $("#cJ").textContent = p.jn;
  $("#cC").textContent = p.cls; $("#cS").textContent = sizeLabel(p.size); $("#conf").hidden = false; $("#cNo").focus();
}
$("#cNo").onclick = closeConfirm;
$("#conf").onclick = e => { if (e.target.id === "conf" && !busy) closeConfirm(); };
$("#cOk").onclick = () => pend && register(pend);
document.addEventListener("keydown", e => {
  if (e.key !== "Escape") return;
  if (!$("#chartM").hidden) chart(false); else if (!$("#conf").hidden && !busy) closeConfirm();
});

function celebrate() {
  const o = $("#done"); o.querySelectorAll(".conf").forEach(x => x.remove());
  for (let i = 0; i < 60; i++) { const c = document.createElement("i"); c.className = "conf";
    c.style.cssText = `left:${Math.random() * 100}%;background:hsl(${Math.random() * 360},90%,60%);animation-duration:${2 + Math.random() * 2}s;animation-delay:${Math.random()}s`; o.appendChild(c); }
}
function showDone(r, fresh) {
  $("#dN").textContent = "#" + r.number; $("#dP").textContent = r.name; $("#dJ").textContent = r.jerseyName || "–";
  $("#dC").textContent = r.cls; $("#dS").textContent = sizeLabel(r.size); $("#done").hidden = false; if (fresh) celebrate();
}
$("#close").onclick = () => $("#done").hidden = true;

function bad(inp, m, text) { $(inp).classList.add("bad"); msg(m, text, "bad"); $(inp).focus(); }
$("#f").onsubmit = e => {
  e.preventDefault(); if (busy) return;
  if (mine) return toast(LOCKED, true);
  $("#err").textContent = ""; ["#name", "#jn", "#cls", "#size"].forEach(s => $(s).classList.remove("bad"));
  const name = clean($("#name").value), jn = clean($("#jn").value).toUpperCase(), cls = clean($("#cls").value), n = parseInt(picked, 10), size = $("#size").value;
  if (name.length < 2) return bad("#name", "#eN", "Enter your full name (at least 2 characters).");
  if (!jn) return bad("#jn", "#eJN", "Enter the name to print on your jersey.");
  if (!cls) return bad("#cls", "#eC", "Enter your class or division.");
  if (!n || n < MIN || n > MAX) return $("#num").focus();
  if (!isFree(n)) return $("#num").focus();
  if (!sizeOf(size)) return bad("#size", "#eS", "Choose your T-shirt size.");
  if (!navigator.onLine) return $("#err").textContent = "You're offline. Reconnect and try again.";
  openConfirm({ name, jn, cls, n, size });
};

async function register(p) {
  if (busy || mine) return;
  busy = true; $("#cOk").disabled = true; renderField();
  try {
    if (!crypto.subtle) throw Object.assign(new Error("NOCRYPTO"));
    const key = await sha(norm(p.name) + "|" + norm(p.cls));
    uid = localStorage.getItem('uid') || crypto.randomUUID();
    localStorage.setItem('uid', uid);

    const res = await fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ number: p.n, name: p.name, jerseyName: p.jn, cls: p.cls, size: p.size, uid })
    });

    if (!res.ok) {
      const data = await res.json();
      throw new Error(data.error);
    }

    closeConfirm(); shown = true; showDone({ number: p.n, name: p.name, jerseyName: p.jn, cls: p.cls, size: p.size }, true);
    localStorage.setItem('myJersey', JSON.stringify({ number: p.n, name: p.name, jerseyName: p.jn, cls: p.cls, size: p.size }));
  } catch (x) {
    closeConfirm();
    $("#err").textContent = x.message === "TAKEN" ? `Jersey #${p.n} was just claimed by someone else. Pick another number.`
      : x.message === "DUP" ? "This student (name + class) already has a jersey."
      : x.message === "NOCRYPTO" ? "This page must be opened over HTTPS."
      : !navigator.onLine ? "Connection lost. Nothing was saved — try again."
      : "Registration failed. Nothing was saved — try again.";
    if (x.message === "TAKEN") { picked = ""; $("#num").value = ""; }
  } finally { busy = false; $("#cOk").disabled = false; renderAll(); }
}

async function fetchData() {
  try {
    const res = await fetch(API);
    if (!res.ok) throw new Error();
    const data = await res.json();
    claimed = new Map(data.numbers.map(n => [String(n), {}]));
    ready = true;
    setStatus("ok", "Live");
    
    const saved = localStorage.getItem('myJersey');
    if (saved && !mine) {
      mine = JSON.parse(saved);
      if (!shown) { shown = true; showDone(mine, false); }
    }
    
    renderAll();
  } catch {
    setStatus("err", "Connection error");
  }
}

uid = localStorage.getItem('uid') || crypto.randomUUID();
localStorage.setItem('uid', uid);

fetchData();
pollInterval = setInterval(fetchData, 5000);

window.addEventListener('online', () => { setStatus("ok", "Live"); fetchData(); });
window.addEventListener('offline', () => setStatus("err", "Offline"));

renderAll();