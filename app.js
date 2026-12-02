"use strict";
const CATS = {
  "Estrutura/Carroceria": "🏗️", "Isolamento": "🧱", "Revestimento/Acabamento": "🎨", "Elétrica": "💡",
  "Energia Solar/Baterias": "☀️", "Hidráulica": "🚰", "Gás": "🔥", "Climatização": "❄️",
  "Móveis/Marcenaria": "🪑", "Cozinha": "🍳", "Banheiro": "🚿", "Cama/Estofados": "🛏️",
  "Janelas/Portas": "🪟", "Ferramentas": "🔧", "Segurança": "🔒", "Eletrodomésticos": "📺", "Outros": "📦"
};
const STATUS = ["Planejado", "Comprado", "Entregue", "Instalado"];
const BOUGHT = STATUS.slice(1);
const PRIO = ["Alta", "Média", "Baixa"];
const KEY = "casaCaminhao.v1";

const $ = id => document.getElementById(id);
const brl = n => (n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const total = p => (+p.qty || 0) * (+p.price || 0);
const isSpent = p => p.status !== "Planejado";
const fmtDate = d => d ? d.split("-").reverse().join("/") : "";
const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

let editing = null;

function clean(items) {
  return items.filter(p => p && typeof p.item === "string").map(p => {
    const planned = p.status === "Planejado";
    return {
      id: String(p.id || uid()), item: p.item,
      date: /^\d{4}-\d{2}-\d{2}$/.test(p.date) ? p.date : (planned ? "" : today()),
      cat: CATS[p.cat] ? p.cat : "Outros", qty: +p.qty || 1, price: +p.price || 0,
      budget: p.budget == null || p.budget === "" ? null : +p.budget,
      status: STATUS.includes(p.status) ? p.status : "Comprado",
      prio: PRIO.includes(p.prio) ? p.prio : "Média",
      buyer: p.buyer ? String(p.buyer) : "", notes: p.notes ? String(p.notes) : ""
    };
  });
}
function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY)) || {};
    return { items: clean(Array.isArray(d.items) ? d.items : []), budget: +d.budget || 0, people: d.people || {},
      lastBackup: d.lastBackup || "", lastCat: d.lastCat || "" };
  } catch { return { items: [], budget: 0, people: {}, lastBackup: "", lastCat: "" }; }
}
let db = load();
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(db)); }
  catch { alert("Não foi possível salvar os dados neste navegador (modo privado ou sem espaço)."); }
}

function fillSelect(el, opts, first) {
  el.innerHTML = (first ? `<option value="">${first}</option>` : "") + opts.map(o => `<option>${esc(o)}</option>`).join("");
}
fillSelect($("fCat"), Object.keys(CATS), "Todas categorias");
fillSelect($("fStatus"), BOUGHT, "Todos status");
fillSelect($("fCatSel"), Object.keys(CATS));
fillSelect($("fStatusSel"), STATUS);
fillSelect($("fPrio"), PRIO);

const PALETTE = ["#2563eb", "#db2777", "#16a34a", "#f97316", "#7c3aed", "#0891b2", "#ca8a04", "#dc2626"];
const colorOf = n => (n && db.people[n]) || "";
function refreshBuyers() {
  const names = Object.keys(db.people).sort();
  $("buyers").innerHTML = names.map(n => `<option value="${esc(n)}">`).join("");
  const cur = $("fBuyer2").value;
  $("fBuyer2").innerHTML = `<option value="">Todas as pessoas</option>` + names.map(n => `<option>${esc(n)}</option>`).join("");
  $("fBuyer2").value = names.includes(cur) ? cur : "";
}
$("fBuyer").addEventListener("input", () => {
  const c = colorOf($("fBuyer").value.trim());
  if (c) $("fColor").value = c;
});

function monthLabel(ym) {
  const [y, m] = ym.split("-");
  return new Date(y, m - 1, 1).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
}

function itemCard(p, planned) {
  const t = total(p);
  const over = p.budget != null && t > p.budget;
  const late = planned && p.date && p.date < today();
  return `
      <div class="item" data-id="${p.id}"${p.buyer ? ` style="--c:${esc(colorOf(p.buyer))}"` : ""}>
        <div class="emo">${CATS[p.cat] || "📦"}</div>
        <div class="info"><b>${esc(p.item)}</b>
          <small>${planned ? (p.date ? "Previsto: " + fmtDate(p.date) : "Sem data prevista") : fmtDate(p.date)}</small><br>
          ${planned ? `<span class="badge prio-${p.prio === "Média" ? "Media" : p.prio}">${p.prio}</span>${late ? `<span class="badge late">atrasada</span>` : ""}`
      : `<span class="badge ${p.status}">${p.status}</span>`}${p.buyer ? `<span class="who">${esc(p.buyer)}</span>` : ""}</div>
        <div class="val">${brl(t)}${p.budget != null ? `<small class="${over ? "over" : "ok"}">orç. ${brl(p.budget)}</small>` : ""}</div>
      </div>${planned ? `<button class="buy-btn" data-buy="${p.id}">✅ Marcar como comprado</button>` : ""}`;
}

function renderList() {
  const q = $("search").value.trim().toLowerCase();
  const fc = $("fCat").value, fs = $("fStatus").value, fb = $("fBuyer2").value;
  const bought = db.items.filter(isSpent);
  const items = bought
    .filter(p => (!fc || p.cat === fc) && (!fs || p.status === fs) && (!fb || p.buyer === fb) &&
      (!q || (p.item + " " + (p.notes || "")).toLowerCase().includes(q)))
    .sort((a, b) => b.date.localeCompare(a.date));
  if (!items.length) {
    $("list").innerHTML = `<div class="empty">${bought.length ? "Nada encontrado." : "Nenhuma compra ainda.<br>Toque no <b>＋</b> para começar."}</div>`;
    return;
  }
  const groups = {};
  items.forEach(p => (groups[p.date.slice(0, 7)] ||= []).push(p));
  $("list").innerHTML = Object.keys(groups).sort().reverse().map(ym => {
    const sum = groups[ym].reduce((s, p) => s + total(p), 0);
    return `<div class="month"><span>${monthLabel(ym)}</span><span>${brl(sum)}</span></div>` +
      groups[ym].map(p => itemCard(p, false)).join("");
  }).join("");
}

function renderPlan() {
  const items = db.items.filter(p => !isSpent(p)).sort((a, b) =>
    (a.date || "9999").localeCompare(b.date || "9999") || PRIO.indexOf(a.prio) - PRIO.indexOf(b.prio));
  $("pTotal").textContent = brl(items.reduce((s, p) => s + total(p), 0));
  $("planList").innerHTML = items.length
    ? items.map(p => itemCard(p, true)).join("")
    : `<div class="empty">Nenhuma compra planejada.<br>Toque no <b>＋</b> e escolha o status <b>Planejado</b>.</div>`;
}

function bars(rows, max) {
  return rows.length ? rows.map(([l, v, c]) => `
    <div class="hb"><div class="l"><span>${esc(l)}</span><span>${brl(v)}</span></div>
    <div class="t"><i style="width:${max ? (v / max * 100) : 0}%${c ? ";background:" + esc(c) : ""}"></i></div></div>`).join("")
    : `<small>Sem dados ainda.</small>`;
}

function renderSummary() {
  const spent = db.items.filter(isSpent), planned = db.items.filter(p => !isSpent(p));
  const sp = spent.reduce((s, p) => s + total(p), 0);
  const pl = planned.reduce((s, p) => s + total(p), 0);
  $("sSpent").textContent = brl(sp);
  $("sPlanned").textContent = brl(pl);
  $("sCount").textContent = spent.length;
  $("totalBudget").value = db.budget ? brl(db.budget) : "";
  const pct = db.budget ? sp / db.budget * 100 : 0;
  $("budgetBar").style.width = Math.min(pct, 100) + "%";
  $("budgetBar").classList.toggle("over", pct > 100);
  $("budgetTxt").textContent = db.budget
    ? `${pct.toFixed(0)}% usado · ${db.budget - sp >= 0 ? "restam " + brl(db.budget - sp) : "estourou " + brl(sp - db.budget)}`
    : "Informe o orçamento para acompanhar o progresso.";
  const proj = db.budget - sp - pl;
  $("budgetTxt2").textContent = db.budget && pl
    ? `Com as compras planejadas: ${proj >= 0 ? "restam " + brl(proj) : "faltam " + brl(-proj)}`
    : "";

  const byCat = {};
  spent.forEach(p => byCat[p.cat] = (byCat[p.cat] || 0) + total(p));
  const catRows = Object.entries(byCat).sort((a, b) => b[1] - a[1]).map(([c, v]) => [(CATS[c] || "") + " " + c, v]);
  $("chCat").innerHTML = bars(catRows, catRows[0]?.[1]);

  const byP = {};
  spent.forEach(p => { const n = p.buyer || "Sem nome"; byP[n] = (byP[n] || 0) + total(p); });
  const pRows = Object.entries(byP).sort((a, b) => b[1] - a[1]).map(([n, v]) => [n, v, colorOf(n) || "#94a3b8"]);
  $("chPeople").innerHTML = bars(pRows, pRows[0]?.[1]);

  const byM = {};
  spent.forEach(p => byM[p.date.slice(0, 7)] = (byM[p.date.slice(0, 7)] || 0) + total(p));
  const ms = Object.keys(byM).sort(), mx = Math.max(0, ...Object.values(byM));
  $("chMonth").innerHTML = ms.length ? `<div class="cols">${ms.map(m => `
    <div class="col"><em>${Math.round(byM[m]).toLocaleString("pt-BR")}</em><i style="height:${mx ? byM[m] / mx * 100 : 0}%"></i>
    <span>${m.slice(5)}/${m.slice(2, 4)}</span></div>`).join("")}</div>` : "<small>Sem dados ainda.</small>";

  const top = [...spent].sort((a, b) => total(b) - total(a)).slice(0, 5).map(p => [p.item, total(p)]);
  $("chTop").innerHTML = bars(top, top[0]?.[1]);
}

function render() { refreshBuyers(); renderList(); renderPlan(); renderSummary(); renderBanner(); }

function renderBanner() {
  const old = !db.lastBackup || (Date.now() - new Date(db.lastBackup)) > 14 * 864e5;
  $("backupBanner").hidden = !(db.items.length && old);
}

let curView = "list";
function openForm(id, override) {
  editing = id ? db.items.find(p => p.id === id) : null;
  const base = editing || { date: curView === "plan" ? "" : today(), cat: CATS[db.lastCat] ? db.lastCat : Object.keys(CATS)[0],
    qty: 1, status: curView === "plan" ? "Planejado" : "Comprado", prio: "Média" };
  const p = { ...base, ...override };
  $("fBuyer").value = p.buyer || "";
  $("fColor").value = colorOf(p.buyer) || PALETTE[Object.keys(db.people).length % PALETTE.length];
  $("formTitle").textContent = editing ? "Editar compra" : (p.status === "Planejado" ? "Nova compra planejada" : "Nova compra");
  $("fItem").value = p.item || ""; $("fDate").value = p.date; $("fCatSel").value = p.cat;
  $("fQty").value = p.qty; $("fPrice").value = p.price ?? ""; $("fBudget").value = p.budget ?? "";
  $("fStatusSel").value = p.status; $("fPrio").value = p.prio || "Média";
  $("fNotes").value = p.notes || ""; $("btnDel").hidden = !editing;
  formMode(); calcTotal(); $("sheet").hidden = false;
  if (!editing) setTimeout(() => $("fItem").focus(), 50);
}
function formMode() {
  const planned = $("fStatusSel").value === "Planejado";
  $("lDateTxt").textContent = planned ? "Data prevista (opcional)" : "Data da compra";
  $("lPriceTxt").textContent = planned ? "Valor estimado (R$)" : "Valor unit. (R$)";
  $("fDate").required = !planned;
  $("fPrice").required = !planned;
  $("lPrio").hidden = !planned;
  if (!planned && !$("fDate").value) $("fDate").value = today();
}
$("fStatusSel").addEventListener("change", formMode);
function calcTotal() { $("fTotal").value = brl((+$("fQty").value || 0) * (+$("fPrice").value || 0)); }
["fQty", "fPrice"].forEach(i => $(i).addEventListener("input", calcTotal));

$("form").addEventListener("submit", e => {
  e.preventDefault();
  const planned = $("fStatusSel").value === "Planejado";
  const p = {
    id: editing?.id || uid(), item: $("fItem").value.trim(), date: $("fDate").value, cat: $("fCatSel").value,
    qty: +$("fQty").value, price: +$("fPrice").value || 0, budget: $("fBudget").value === "" ? null : +$("fBudget").value,
    status: $("fStatusSel").value, prio: $("fPrio").value, notes: $("fNotes").value.trim(),
    buyer: $("fBuyer").value.trim()
  };
  if (!p.item) return;
  if (!planned && !p.date) p.date = today();
  if (p.buyer) db.people[p.buyer] = $("fColor").value;
  db.lastCat = p.cat;
  if (editing) db.items[db.items.indexOf(editing)] = p; else db.items.push(p);
  save(); render(); $("sheet").hidden = true;
});
$("btnDel").onclick = () => {
  if (editing && confirm(`Excluir "${editing.item}"?`)) {
    db.items = db.items.filter(p => p !== editing); save(); render(); $("sheet").hidden = true;
  }
};
$("btnClose").onclick = () => $("sheet").hidden = true;
$("fab").onclick = () => openForm();
const itemClick = e => {
  const b = e.target.closest("[data-buy]");
  if (b) return openForm(b.dataset.buy, { status: "Comprado", date: today() });
  const it = e.target.closest(".item"); if (it) openForm(it.dataset.id);
};
$("list").addEventListener("click", itemClick);
$("planList").addEventListener("click", itemClick);
["sheet", "menu"].forEach(id => $(id).addEventListener("click", e => { if (e.target.id === id) $(id).hidden = true; }));
document.addEventListener("keydown", e => { if (e.key === "Escape") { $("sheet").hidden = true; $("menu").hidden = true; } });
["search", "fCat", "fStatus", "fBuyer2"].forEach(i => $(i).addEventListener("input", renderList));

$("totalBudget").addEventListener("focus", e => e.target.value = db.budget || "");
$("totalBudget").addEventListener("blur", e => {
  let s = String(e.target.value).replace(/[^\d,.-]/g, "");
  s = s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s;
  db.budget = Math.max(0, parseFloat(s) || 0);
  save(); renderSummary();
});

const TITLES = { list: "🚚 Compras", plan: "🗓️ Planejadas", summary: "📊 Resumo" };
document.querySelectorAll(".tabs button").forEach(b => b.onclick = () => {
  document.querySelectorAll(".tabs button").forEach(x => x.classList.toggle("on", x === b));
  const v = curView = b.dataset.view;
  ["list", "plan", "summary"].forEach(n => $("view-" + n).hidden = v !== n);
  $("fab").hidden = v === "summary";
  $("title").textContent = TITLES[v];
  if (v === "summary") renderSummary();
  scrollTo(0, 0);
});

// Menu / backup
function download(name, text, type) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function doBackup() {
  db.lastBackup = new Date().toISOString(); save();
  download(`backup-casa-caminhao-${today()}.json`, JSON.stringify(db), "application/json");
  renderBanner(); lastBackupTxt();
}
function lastBackupTxt() {
  $("lastBackup").textContent = db.lastBackup ? "Último backup: " + fmtDate(db.lastBackup.slice(0, 10)) : "Nenhum backup feito ainda.";
}
$("btnMenu").onclick = () => { lastBackupTxt(); $("menu").hidden = false; };
$("menuClose").onclick = () => $("menu").hidden = true;
$("mBackup").onclick = doBackup;
$("bnBackup").onclick = doBackup;
$("mExport").onclick = () => {
  const head = ["Status", "Data", "Categoria", "Item", "Qtd", "Valor unitário", "Total", "Orçado", "Prioridade", "Comprador", "Obs"];
  // evita que o Excel interprete texto como fórmula
  const cell = v => { let s = String(v ?? ""); if (/^[=+\-@]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
  const num = v => v == null || v === "" ? "" : String(v).replace(".", ",");
  const rows = [...db.items].sort((a, b) => (a.date || "9999").localeCompare(b.date || "9999")).map(p =>
    [p.status, fmtDate(p.date), p.cat, p.item, num(p.qty), num(p.price), num(total(p)), num(p.budget),
    p.status === "Planejado" ? p.prio : "", p.buyer, p.notes].map(cell).join(";"));
  download(`compras-casa-caminhao-${today()}.csv`, "\ufeff" + [head.map(cell).join(";"), ...rows].join("\r\n"), "text/csv");
};
$("mImport").onclick = () => $("fileIn").click();
$("fileIn").onchange = async e => {
  try {
    const d = JSON.parse(await e.target.files[0].text());
    if (!Array.isArray(d.items)) throw 0;
    if (confirm("Substituir os dados atuais pelo backup?")) {
      localStorage.setItem(KEY, JSON.stringify(d)); db = load(); save(); render(); $("menu").hidden = true;
    }
  } catch { alert("Arquivo de backup inválido."); }
  e.target.value = "";
};
$("mClear").onclick = () => {
  if (confirm("Apagar TODAS as compras? Isso não pode ser desfeito. (Faça um backup antes.)")) {
    db = { items: [], budget: 0, people: {}, lastBackup: db.lastBackup, lastCat: "" }; save(); render(); $("menu").hidden = true;
  }
};

render();
if (navigator.storage?.persist) navigator.storage.persist();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");
