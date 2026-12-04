"use strict";
const FALLBACK_CAT = "Outros"; // não pode ser renomeada nem apagada
const DEFAULT_CATS = [
  ["Cozinha", "🍳"], ["Escritório", "💻"], ["Sala", "🛋️"], ["Quarto", "🛏️"],
  ["Área de serviço", "🧺"], ["Área externa", "🌳"], [FALLBACK_CAT, "📦"]
].map(([name, icon]) => ({ name, icon }));
const CATS_VER = 2;
// Nomes de versões anteriores, para não perder a classificação dos itens já lançados
const OLD_CATS = {
  "Eletrodomésticos": "Cozinha", "Gás": "Cozinha",
  "Quarto/Cama/Banho": "Quarto", "Cama/Estofados": "Quarto",
  "Móveis": "Sala", "Móveis/Marcenaria": "Sala", "Decoração": "Sala",
  "Área externa/Jardim": "Área externa",
  "Limpeza/Organização": "Área de serviço", "Hidráulica": "Área de serviço"
};
const ICONS = ["🏗️", "🧱", "🎨", "🖌️", "💡", "🔌", "🚰", "🚿", "🛁", "🚽", "🔥", "❄️", "🌀", "🪑", "🛋️", "🛏️", "🍳", "🍽️", "🧺",
  "🪟", "🚪", "🔑", "🔒", "🖼️", "🪴", "🌳", "🌷", "🧹", "🧽", "📦", "🔧", "🔨", "🪚", "🪜", "📺", "🧊", "🔊", "💻", "☀️", "🔋",
  "🚗", "🐶", "🐱", "👶", "👕", "🛒", "💰", "🎁", "⭐", "❤️"];
function cleanCats(arr) {
  const out = [];
  (Array.isArray(arr) ? arr : []).forEach(c => {
    const name = c && typeof c.name === "string" ? c.name.trim() : "";
    if (name && !out.some(o => o.name.toLowerCase() === name.toLowerCase()))
      out.push({ name, icon: typeof c.icon === "string" && c.icon ? c.icon : "📦" });
  });
  if (!out.length) return DEFAULT_CATS.map(c => ({ ...c }));
  if (!out.some(c => c.name === FALLBACK_CAT)) out.push({ name: FALLBACK_CAT, icon: "📦" });
  return out;
}
const catOf = (c, cats) => cats.some(x => x.name === c) ? c
  : (cats.some(x => x.name === OLD_CATS[c]) ? OLD_CATS[c] : FALLBACK_CAT);
const STATUS = ["Planejado", "Comprado", "Entregue", "Instalado"];
const BOUGHT = STATUS.slice(1);
const PRIO = ["Alta", "Média", "Baixa"];
const KEY = "casaCaminhao.v1";
const MODALS = ["sheet", "menu", "catSheet", "iconSheet", "syncSheet"];

const $ = id => document.getElementById(id);
const brl = n => (n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const total = p => (+p.qty || 0) * (+p.price || 0);
const isSpent = p => p.status !== "Planejado";
const fmtDate = d => d ? d.split("-").reverse().join("/") : "";
const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const validDate = d => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  const [y, m, dd] = d.split("-").map(Number), t = new Date(y, m - 1, dd);
  return t.getFullYear() === y && t.getMonth() === m - 1 && t.getDate() === dd;
};
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

let editing = null;

function clean(items, cats) {
  const seen = new Set();
  return items.filter(p => p && typeof p.item === "string").map(p => {
    const planned = p.status === "Planejado";
    let id = String(p.id || "").replace(/[^\w-]/g, "");
    if (!id || seen.has(id)) id = uid();
    seen.add(id);
    return {
      id, item: p.item,
      date: validDate(p.date) ? p.date : (planned ? "" : today()),
      cat: catOf(p.cat, cats), qty: +p.qty > 0 ? +p.qty : 1, price: Math.max(0, +p.price || 0),
      budget: p.budget == null || p.budget === "" || !isFinite(+p.budget) ? null : Math.max(0, +p.budget),
      status: STATUS.includes(p.status) ? p.status : "Comprado",
      prio: PRIO.includes(p.prio) ? p.prio : "Média",
      buyer: p.buyer ? String(p.buyer) : "", notes: p.notes ? String(p.notes) : "", upd: +p.upd > 0 ? +p.upd : 0
    };
  });
}
function cleanPeople(o) {
  const out = Object.create(null);
  if (o && typeof o === "object" && !Array.isArray(o))
    for (const [k, v] of Object.entries(o)) if (/^#[0-9a-f]{6}$/i.test(v)) out[k] = v;
  return out;
}
function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY)) || {};
    const cats = cleanCats(d.catsV === CATS_VER ? d.cats : null);
    return { items: clean(Array.isArray(d.items) ? d.items : [], cats), budget: Math.max(0, +d.budget || 0), people: cleanPeople(d.people),
      lastBackup: typeof d.lastBackup === "string" ? d.lastBackup : "", lastCat: d.lastCat || "", cats, catsV: CATS_VER };
  } catch { return { items: [], budget: 0, people: cleanPeople(), lastBackup: "", lastCat: "", cats: cleanCats(), catsV: CATS_VER }; }
}
let db = load();
function save(quiet) {
  // remove pessoas que não aparecem em nenhuma compra (ex.: nome digitado errado)
  const used = new Set(db.items.map(p => p.buyer));
  Object.keys(db.people).forEach(n => { if (!used.has(n)) delete db.people[n]; });
  try { localStorage.setItem(KEY, JSON.stringify(db)); }
  catch { alert("Não foi possível salvar os dados neste navegador (modo privado ou sem espaço)."); }
  if (!quiet) window.__afterSave?.();
}

function fillSelect(el, opts, first) {
  el.innerHTML = (first ? `<option value="">${first}</option>` : "") + opts.map(o => `<option>${esc(o)}</option>`).join("");
}
const iconOf = n => db.cats.find(c => c.name === n)?.icon || "📦";
const iconHtml = ic => ic.startsWith("data:") ? `<img class="cimg" src="${esc(ic)}" alt="">` : esc(ic);
function refreshCats() {
  const names = db.cats.map(c => c.name);
  [["fCat", "Todos os cômodos"], ["fCatSel", ""]].forEach(([id, first]) => {
    const cur = $(id).value;
    fillSelect($(id), names, first);
    $(id).value = names.includes(cur) ? cur : "";
  });
}
fillSelect($("fStatus"), BOUGHT, "Todos status");
fillSelect($("fStatusSel"), STATUS);
fillSelect($("fPrio"), PRIO);

const PALETTE = ["#2563eb", "#db2777", "#16a34a", "#f97316", "#7c3aed", "#0891b2", "#ca8a04", "#dc2626"];
const colorOf = n => (n && Object.prototype.hasOwnProperty.call(db.people, n)) ? db.people[n] : "";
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
        <div class="emo">${iconHtml(iconOf(p.cat))}</div>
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

function bars(rows, max, html) {
  return rows.length ? rows.map(([l, v, c]) => `
    <div class="hb"><div class="l"><span>${html ? l : esc(l)}</span><span>${brl(v)}</span></div>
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

    const byCat = new Map(), add = (m, k, v) => m.set(k, (m.get(k) || 0) + v);
    spent.forEach(p => add(byCat, p.cat, total(p)));
    const catRows = [...byCat].sort((a, b) => b[1] - a[1]).map(([c, v]) => [iconHtml(iconOf(c)) + " " + esc(c), v]);
    $("chCat").innerHTML = bars(catRows, catRows[0]?.[1], true);

    const byP = new Map();
    spent.forEach(p => add(byP, p.buyer || "Sem nome", total(p)));
    const pRows = [...byP].sort((a, b) => b[1] - a[1]).map(([n, v]) => [n, v, colorOf(n) || "#94a3b8"]);
  $("chPeople").innerHTML = bars(pRows, pRows[0]?.[1]);

    const byM = new Map();
    spent.forEach(p => add(byM, p.date.slice(0, 7), total(p)));
    const ms = [...byM.keys()].sort(), mx = Math.max(0, ...byM.values());
  $("chMonth").innerHTML = ms.length ? `<div class="cols">${ms.map(m => `
      <div class="col"><em>${Math.round(byM.get(m)).toLocaleString("pt-BR")}</em><i style="height:${mx ? byM.get(m) / mx * 100 : 0}%"></i>
    <span>${m.slice(5)}/${m.slice(2, 4)}</span></div>`).join("")}</div>` : "<small>Sem dados ainda.</small>";

  const top = [...spent].sort((a, b) => total(b) - total(a)).slice(0, 5).map(p => [p.item, total(p)]);
  $("chTop").innerHTML = bars(top, top[0]?.[1]);
}

function render() { refreshCats(); refreshBuyers(); renderList(); renderPlan(); renderSummary(); renderBanner(); }

function renderBanner() {
  const old = !db.lastBackup || (Date.now() - new Date(db.lastBackup)) > 14 * 864e5;
  $("backupBanner").hidden = !(db.items.length && old);
}

let curView = "list";
function openForm(id, override) {
  editing = id ? db.items.find(p => p.id === id) : null;
  const base = editing || { date: curView === "plan" ? "" : today(), cat: db.cats.some(c => c.name === db.lastCat) ? db.lastCat : db.cats[0].name,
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
  $("buyerRow").hidden = planned;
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
    buyer: planned ? "" : $("fBuyer").value.trim()
  };
  if (!p.item) return;
  const known = Object.keys(db.people).find(n => n.toLowerCase() === p.buyer.toLowerCase());
  if (known) p.buyer = known;
  if (!planned && !p.date) p.date = today();
  if (p.buyer) db.people[p.buyer] = $("fColor").value;
  db.lastCat = p.cat;
  const at = editing ? db.items.findIndex(x => x.id === editing.id) : -1;
  if (at >= 0) db.items[at] = p; else db.items.push(p);
  save(); render(); $("sheet").hidden = true;
});
$("btnDel").onclick = () => {
  if (editing && confirm(`Excluir "${editing.item}"?`)) {
    db.items = db.items.filter(p => p.id !== editing.id); save(); render(); $("sheet").hidden = true;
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
MODALS.forEach(id => $(id).addEventListener("click", e => { if (e.target.id === id) $(id).hidden = true; }));
document.addEventListener("keydown", e => { if (e.key === "Escape") MODALS.forEach(id => $(id).hidden = true); });

// Botão Voltar (Android/navegador) fecha a janela aberta em vez de sair do app.
// Cada janela aberta ocupa uma entrada no histórico; "order" guarda a ordem de abertura.
{
  let order = [], depth = 0, busy = false, target = 0, tm = 0;
  const reconcile = () => {
    if (busy) return;
    if (order.length > depth) { while (depth < order.length) { history.pushState({ modal: 1 }, ""); depth++; } }
    else if (order.length < depth) { busy = true; target = order.length; history.go(target - depth); }
  };
  const obs = new MutationObserver(() => {
    order = order.filter(id => !$(id).hidden);
    MODALS.forEach(id => { if (!$(id).hidden && !order.includes(id)) order.push(id); });
    clearTimeout(tm); tm = setTimeout(reconcile, 0);
  });
  MODALS.forEach(id => obs.observe($(id), { attributes: true, attributeFilter: ["hidden"] }));
  window.addEventListener("popstate", () => {
    if (busy) { busy = false; depth = target; reconcile(); return; }
    if (depth > 0) { depth--; const id = order.pop(); if (id) $(id).hidden = true; }
  });
}
["search", "fCat", "fStatus", "fBuyer2"].forEach(i => $(i).addEventListener("input", renderList));

$("totalBudget").addEventListener("focus", e => e.target.value = db.budget || "");
$("totalBudget").addEventListener("blur", e => {
  let s = String(e.target.value).replace(/[^\d,.-]/g, "");
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  db.budget = Math.max(0, parseFloat(s) || 0);
  save(); renderSummary();
});

const TITLES = { list: "🏠 Compras", plan: "🗓️ Planejadas", summary: "📊 Resumo" };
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
// Em celulares usa a folha de compartilhar (o download direto falha em apps instalados no iPhone)
async function saveFile(name, text, type) {
  const file = new File([text], name, { type });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: name }); return true; }
    catch (e) { if (e.name === "AbortError") return false; }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(file);
  a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  return true;
}
async function doBackup() {
  if (!await saveFile(`backup-casa-${today()}.json`, JSON.stringify(db), "application/json")) return;
  db.lastBackup = new Date().toISOString(); save();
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
  const head = ["Status", "Data", "Cômodo", "Item", "Qtd", "Valor unitário", "Total", "Orçado", "Prioridade", "Comprador", "Obs"];
  // evita que planilhas interpretem texto como fórmula
  const cell = v => { let s = String(v ?? ""); if (/^[=+\-@]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
  const num = v => v == null || v === "" ? "" : String(v).replace(".", ",");
  const rows = [...db.items].sort((a, b) => (a.date || "9999").localeCompare(b.date || "9999")).map(p =>
    [p.status, fmtDate(p.date), p.cat, p.item, num(p.qty), num(p.price), num(total(p)), num(p.budget),
    p.status === "Planejado" ? p.prio : "", p.buyer, p.notes].map(cell).join(";"));
  saveFile(`compras-casa-${today()}.csv`, "\ufeff" + [head.map(cell).join(";"), ...rows].join("\r\n"), "text/csv");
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
  if (confirm("Apagar TODAS as compras? Isso não pode ser desfeito. (Faça um backup antes.)" +
    (window.syncOn?.() ? "\nA sincronização online também apagará na planilha e nos outros aparelhos." : ""))) {
    db = { items: [], budget: 0, people: cleanPeople(), lastBackup: db.lastBackup, lastCat: "", cats: db.cats, catsV: CATS_VER }; save(); render(); $("menu").hidden = true;
  }
};

// Gerenciar cômodos (nome + ícone/foto)
let iconFor = null;
function renderCats() {
  $("catList").innerHTML = db.cats.map((c, i) => `
    <div class="catrow">
      <button type="button" class="cicon" data-ic="${i}" aria-label="Trocar ícone">${iconHtml(c.icon)}</button>
      <input data-nm="${i}" value="${esc(c.name)}" maxlength="40"${c.name === FALLBACK_CAT ? " readonly" : ""} aria-label="Nome do cômodo">
      ${c.name === FALLBACK_CAT ? "" : `<button type="button" class="cdel" data-del="${i}" aria-label="Apagar">🗑️</button>`}
    </div>`).join("");
}
function afterCatChange() { save(); render(); renderCats(); }
$("mCats").onclick = () => { $("menu").hidden = true; renderCats(); $("catSheet").hidden = false; };
$("catClose").onclick = () => $("catSheet").hidden = true;
$("catAdd").onclick = () => {
  let n = "Novo cômodo", k = 2;
  while (db.cats.some(c => c.name.toLowerCase() === n.toLowerCase())) n = "Novo cômodo " + k++;
  db.cats.splice(db.cats.length - 1, 0, { name: n, icon: "📦" });
  afterCatChange();
  const inp = $("catList").querySelector(`[data-nm="${db.cats.length - 2}"]`);
  inp.focus(); inp.select();
};
$("catList").addEventListener("change", e => {
  const i = e.target.dataset.nm; if (i === undefined) return;
  const c = db.cats[i], name = e.target.value.trim();
  if (!name) { e.target.value = c.name; return; }
  if (db.cats.some((o, j) => j != i && o.name.toLowerCase() === name.toLowerCase())) {
    alert("Já existe um cômodo com esse nome."); e.target.value = c.name; return;
  }
  db.items.forEach(p => { if (p.cat === c.name) p.cat = name; });
  if (db.lastCat === c.name) db.lastCat = name;
  c.name = name; save(); render();
});
$("catList").addEventListener("click", e => {
  const ic = e.target.closest("[data-ic]"), del = e.target.closest("[data-del]");
  if (ic) { iconFor = +ic.dataset.ic; $("iconGrid").innerHTML = ICONS.map(x => `<button type="button" data-e="${x}">${x}</button>`).join(""); $("iconSheet").hidden = false; }
  if (del) {
    const c = db.cats[del.dataset.del], n = db.items.filter(p => p.cat === c.name).length;
    if (!confirm(`Apagar o cômodo "${c.name}"?` + (n ? `\n${n} item(ns) irão para "${FALLBACK_CAT}".` : ""))) return;
    db.items.forEach(p => { if (p.cat === c.name) p.cat = FALLBACK_CAT; });
    db.cats.splice(del.dataset.del, 1); afterCatChange();
  }
});
function setIcon(icon) {
  if (iconFor == null || !db.cats[iconFor]) return;
  db.cats[iconFor].icon = icon; $("iconSheet").hidden = true; afterCatChange();
}
$("iconGrid").addEventListener("click", e => { const b = e.target.closest("[data-e]"); if (b) setIcon(b.dataset.e); });
$("iconClose").onclick = () => $("iconSheet").hidden = true;
$("iconPhoto").onclick = () => $("photoIn").click();
$("photoIn").onchange = e => {
  const f = e.target.files[0]; e.target.value = "";
  if (!f) return;
  const url = URL.createObjectURL(f), img = new Image();
  img.onload = () => {
    const S = 96, cv = document.createElement("canvas"); cv.width = cv.height = S;
    const g = cv.getContext("2d"), m = Math.min(img.width, img.height);
    g.fillStyle = "#fff"; g.fillRect(0, 0, S, S);
    g.drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, S, S);
    URL.revokeObjectURL(url); setIcon(cv.toDataURL("image/jpeg", 0.85));
  };
  img.onerror = () => { URL.revokeObjectURL(url); alert("Não foi possível abrir essa imagem."); };
  img.src = url;
};

render();
if (navigator.storage?.persist) navigator.storage.persist();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");
