const $ = s => document.querySelector(s);
const API = '/api/admin';
const ADMIN_PASSWORD = 'YOUR_ADMIN_PASSWORD'; // ⚠️ CHANGE THIS to match Vercel env variable!
const MIN = 1, MAX = 999;
const SIZES = [
  ["20","Kids 20",10,18],["22","Kids 22",11,19],["24","Kids 24",12,20],["26","Kids 26",13,21],
  ["28","Kids 28",14,22],["30","Kids 30",15,23],["32","Kids 32",16,24],
  ["XS","XS (34)",17,25],["S","S (36)",18,26],["M","M (38)",19,27],["L","L (40)",20,28],
  ["XL","XL (42)",21,29],["2XL","2XL (44)",22,30],["3XL","3XL (46)",23,31]
];

let rows = [];
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
let tt; function toast(m, bad) { const t = $("#toast"); t.textContent = m; t.className = "show" + (bad ? " bad" : ""); clearTimeout(tt); tt = setTimeout(() => t.className = "", 3500); }

const open = o => { $("#adm").hidden = !o; (o ? (localStorage.getItem('adminAuth') ? $("#aX") : $("#pw")) : $("#admB")).focus(); };
$("#admB").onclick = () => open($("#adm").hidden);
$("#aX").onclick = () => open(false);
document.addEventListener("keydown", e => { if (e.key === "Escape" && !$("#adm").hidden) open(false); });

$("#lf").onsubmit = e => {
  e.preventDefault(); $("#lerr").textContent = "";
  if ($("#pw").value === ADMIN_PASSWORD) {
    localStorage.setItem('adminAuth', 'true');
    $("#lf").hidden = true; $("#panel").hidden = false; $("#aOut").hidden = false;
    fetchData();
  } else {
    $("#lerr").textContent = "Wrong password.";
  }
  $("#pw").value = "";
};
$("#aOut").onclick = () => {
  localStorage.removeItem('adminAuth');
  $("#lf").hidden = false; $("#panel").hidden = true; $("#aOut").hidden = true;
  rows = [];
};

async function fetchData() {
  if (!localStorage.getItem('adminAuth')) return;
  try {
    const res = await fetch(API, { headers: { 'Authorization': `Bearer ${ADMIN_PASSWORD}` } });
    if (!res.ok) throw new Error();
    const data = await res.json();
    rows = Object.entries(data.jerseys || {}).map(([n, v]) => ({ n: +n, ...JSON.parse(v) })).sort((a, b) => a.n - b.n);
    draw();
  } catch {
    toast("Could not load data", true);
  }
}

setInterval(fetchData, 5000);

function draw() {
  const q = $("#q").value.trim().toLowerCase();
  const view = rows.filter(r => !q || `${r.n} ${r.name} ${r.jerseyName || ""} ${r.cls} ${r.size || ""}`.toLowerCase().includes(q));
  $("#rows").innerHTML = view.map(r => `<tr><td>#${r.n}</td><td>${esc(r.name)}</td><td>${esc(r.jerseyName || "–")}</td><td>${esc(r.cls)}</td><td>${esc(r.size || "–")}</td><td><button class="btn red sm" data-n="${r.n}" data-k="${r.key}">Release</button></td></tr>`).join("")
    || '<tr><td colspan="6" class="lbl">No registrations match.</td></tr>';
  $("#aT").textContent = MAX - MIN + 1; $("#aO").textContent = rows.length; $("#aF").textContent = MAX - MIN + 1 - rows.length;
  const cnt = {}; rows.forEach(r => { const k = r.size || "?"; cnt[k] = (cnt[k] || 0) + 1; });
  const ord = k => { const i = SIZES.findIndex(s => s[0] === k); return i < 0 ? 99 : i; };
  $("#tally").innerHTML = Object.keys(cnt).sort((a, b) => ord(a) - ord(b)).map(k => `<span>${esc(k)} <b>${cnt[k]}</b></span>`).join("") || '<span class="lbl">No registrations yet</span>';
}
$("#q").oninput = draw;

$("#rows").onclick = async e => {
  const b = e.target.closest("[data-n]"); if (!b) return;
  const r = rows.find(x => x.n === +b.dataset.n);
  if (!r || !confirm(`Release #${r.n} (${r.name}, ${r.cls})? The student can register again.`)) return;
  try {
    const res = await fetch(API, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${ADMIN_PASSWORD}` },
      body: JSON.stringify({ number: r.n, key: r.key })
    });
    if (!res.ok) throw new Error();
    toast(`Jersey #${r.n} released`);
    fetchData();
  } catch { toast("Release failed", true); }
};

$("#csv").onclick = () => {
  const safe = v => { v = String(v ?? ""); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return `"${v.replace(/"/g, '""')}"`; };
  const body = rows.map(r => [r.n, r.name, r.jerseyName, r.cls, r.size].map(safe).join(","));
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["Number,Name,Jersey name,Class,Size\n" + body.join("\n")], { type: "text/csv" }));
  a.download = "jersey-registrations.csv"; a.click(); URL.revokeObjectURL(a.href);
};