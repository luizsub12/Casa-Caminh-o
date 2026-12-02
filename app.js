"use strict";
const CATS = {
  "Estrutura/Carroceria": "🏗️", "Isolamento": "🧱", "Revestimento/Acabamento": "🎨", "Elétrica": "💡",
  "Energia Solar/Baterias": "☀️", "Hidráulica": "🚰", "Gás": "🔥", "Climatização": "❄️",
  "Móveis/Marcenaria": "🪑", "Cozinha": "🍳", "Banheiro": "🚿", "Cama/Estofados": "🛏️",
  "Janelas/Portas": "🪟", "Ferramentas": "🔧", "Segurança": "🔒", "Eletrodomésticos": "📺", "Outros": "📦"
};
const STATUS = ["Planejado", "Comprado", "Entregue", "Instalado"];
const PAY = ["Pix", "Cartão crédito", "Cartão débito", "Boleto", "Dinheiro", "Transferência"];
const KEY = "casaCaminhao.v1";

const $ = id => document.getElementById(id);
const brl = n => (n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const total = p => (+p.qty || 0) * (+p.price || 0);
const isSpent = p => p.status !== "Planejado";

let db = load();
let editing = null;

function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) || { items: [], budget: 0 }; }
  catch { return { items: [], budget: 0 }; }
}
function save() { localStorage.setItem(KEY, JSON.stringify(db)); }
const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

function fillSelect(el, opts, first) {
  el.innerHTML = (first ? `<option value="">${first}</option>` : "") + opts.map(o => `<option>${esc(o)}</option>`).join("");
}
fillSelect($("fCat"), Object.keys(CATS), "Todas categorias");
fillSelect($("fStatus"), STATUS, "Todos status");
fillSelect($("fCatSel"), Object.keys(CATS));
fillSelect($("fStatusSel"), STATUS);
fillSelect($("fPay"), PAY);

function monthLabel(ym) {
  const [y, m] = ym.split("-");
  return new Date(y, m - 1, 1).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
}

function renderList() {
  const q = $("search").value.trim().toLowerCase();
  const fc = $("fCat").value, fs = $("fStatus").value;
  const items = db.items
    .filter(p => (!fc || p.cat === fc) && (!fs || p.status === fs) &&
      (!q || (p.item + " " + (p.store || "") + " " + (p.notes || "")).toLowerCase().includes(q)))
    .sort((a, b) => b.date.localeCompare(a.date));
  if (!items.length) {
    $("list").innerHTML = `<div class="empty">${db.items.length ? "Nada encontrado." : "Nenhuma compra ainda.<br>Toque no <b>＋</b> para começar."}</div>`;
    return;
  }
  const groups = {};
  items.forEach(p => (groups[p.date.slice(0, 7)] ||= []).push(p));
  $("list").innerHTML = Object.keys(groups).sort().reverse().map(ym => {
    const sum = groups[ym].filter(isSpent).reduce((s, p) => s + total(p), 0);
    return `<div class="month"><span>${monthLabel(ym)}</span><span>${brl(sum)}</span></div>` +
      groups[ym].map(p => `
      <div class="item" data-id="${p.id}">
        <div class="emo">${CATS[p.cat] || "📦"}</div>
        <div class="info"><b>${esc(p.item)}</b>
          <small>${p.date.split("-").reverse().join("/")}${p.store ? " · " + esc(p.store) : ""}</small><br>
          <span class="badge ${p.status}">${p.status}</span></div>
        <div class="val">${brl(total(p))}</div>
      </div>`).join("");
  }).join("");
}

function bars(rows, max) {
  return rows.length ? rows.map(([l, v]) => `
    <div class="hb"><div class="l"><span>${esc(l)}</span><span>${brl(v)}</span></div>
    <div class="t"><i style="width:${max ? (v / max * 100) : 0}%"></i></div></div>`).join("")
    : `<small>Sem dados ainda.</small>`;
}

function renderSummary() {
  const spent = db.items.filter(isSpent), planned = db.items.filter(p => !isSpent(p));
  const sp = spent.reduce((s, p) => s + total(p), 0);
  const pl = planned.reduce((s, p) => s + total(p), 0);
  $("sSpent").textContent = brl(sp);
  $("sPlanned").textContent = brl(pl);
  $("sCount").textContent = db.items.length;
  $("totalBudget").value = db.budget ? brl(db.budget) : "";
  const pct = db.budget ? sp / db.budget * 100 : 0;
  $("budgetBar").style.width = Math.min(pct, 100) + "%";
  $("budgetBar").classList.toggle("over", pct > 100);
  $("budgetTxt").textContent = db.budget
    ? `${pct.toFixed(0)}% usado · ${db.budget - sp >= 0 ? "restam " + brl(db.budget - sp) : "estourou " + brl(sp - db.budget)}`
    : "Informe o orçamento para acompanhar o progresso.";

  const byCat = {};
  spent.forEach(p => byCat[p.cat] = (byCat[p.cat] || 0) + total(p));
  const catRows = Object.entries(byCat).sort((a, b) => b[1] - a[1]).map(([c, v]) => [(CATS[c] || "") + " " + c, v]);
  $("chCat").innerHTML = bars(catRows, catRows[0]?.[1]);

  const byM = {};
  spent.forEach(p => byM[p.date.slice(0, 7)] = (byM[p.date.slice(0, 7)] || 0) + total(p));
  const ms = Object.keys(byM).sort(), mx = Math.max(0, ...Object.values(byM));
  $("chMonth").innerHTML = ms.length ? `<div class="cols">${ms.map(m => `
    <div class="col"><em>${Math.round(byM[m]).toLocaleString("pt-BR")}</em><i style="height:${byM[m] / mx * 100}%"></i>
    <span>${m.slice(5)}/${m.slice(2, 4)}</span></div>`).join("")}</div>` : "<small>Sem dados ainda.</small>";

  const top = [...spent].sort((a, b) => total(b) - total(a)).slice(0, 5).map(p => [p.item, total(p)]);
  $("chTop").innerHTML = bars(top, top[0]?.[1]);
}

function render() { renderList(); renderSummary(); }

function openForm(id) {
  editing = id ? db.items.find(p => p.id === id) : null;
  const p = editing || { date: today(), cat: Object.keys(CATS)[0], qty: 1, status: "Comprado", pay: "Pix" };
  $("formTitle").textContent = editing ? "Editar compra" : "Nova compra";
  $("fItem").value = p.item || ""; $("fDate").value = p.date; $("fCatSel").value = p.cat;
  $("fQty").value = p.qty; $("fPrice").value = p.price ?? ""; $("fBudget").value = p.budget ?? "";
  $("fStatusSel").value = p.status; $("fStore").value = p.store || ""; $("fPay").value = p.pay || "Pix";
  $("fNotes").value = p.notes || ""; $("btnDel").hidden = !editing;
  calcTotal(); $("sheet").hidden = false;
  if (!editing) setTimeout(() => $("fItem").focus(), 50);
}
function calcTotal() { $("fTotal").value = brl((+$("fQty").value || 0) * (+$("fPrice").value || 0)); }
["fQty", "fPrice"].forEach(i => $(i).addEventListener("input", calcTotal));

$("form").addEventListener("submit", e => {
  e.preventDefault();
  const p = {
    id: editing?.id || uid(), item: $("fItem").value.trim(), date: $("fDate").value, cat: $("fCatSel").value,
    qty: +$("fQty").value, price: +$("fPrice").value, budget: $("fBudget").value === "" ? null : +$("fBudget").value,
    status: $("fStatusSel").value, store: $("fStore").value.trim(), pay: $("fPay").value, notes: $("fNotes").value.trim()
  };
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
$("list").addEventListener("click", e => { const it = e.target.closest(".item"); if (it) openForm(it.dataset.id); });
["search", "fCat", "fStatus"].forEach(i => $(i).addEventListener("input", renderList));

$("totalBudget").addEventListener("focus", e => e.target.value = db.budget || "");
$("totalBudget").addEventListener("blur", e => {
  db.budget = parseFloat(String(e.target.value).replace(/[^\d,.-]/g, "").replace(",", ".")) || 0;
  save(); renderSummary();
});

document.querySelectorAll(".tabs button").forEach(b => b.onclick = () => {
  document.querySelectorAll(".tabs button").forEach(x => x.classList.toggle("on", x === b));
  const v = b.dataset.view;
  $("view-list").hidden = v !== "list"; $("view-summary").hidden = v !== "summary";
  $("fab").hidden = v !== "list";
  $("title").textContent = v === "list" ? "🚚 Compras" : "📊 Resumo";
  if (v === "summary") renderSummary();
  scrollTo(0, 0);
});

// Menu / backup
function download(name, text, type) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
$("btnMenu").onclick = () => $("menu").hidden = false;
$("menuClose").onclick = () => $("menu").hidden = true;
$("mBackup").onclick = () => download(`backup-casa-caminhao-${today()}.json`, JSON.stringify(db), "application/json");
$("mExport").onclick = () => {
  const head = ["Data", "Categoria", "Item", "Loja", "Qtd", "Valor unitário", "Total", "Orçado", "Status", "Pagamento", "Obs"];
  const cell = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const num = v => v == null || v === "" ? "" : String(v).replace(".", ",");
  const rows = [...db.items].sort((a, b) => a.date.localeCompare(b.date)).map(p =>
    [p.date.split("-").reverse().join("/"), p.cat, p.item, p.store, num(p.qty), num(p.price), num(total(p)), num(p.budget), p.status, p.pay, p.notes].map(cell).join(";"));
  download(`compras-casa-caminhao-${today()}.csv`, "\ufeff" + [head.map(cell).join(";"), ...rows].join("\r\n"), "text/csv");
};
$("mImport").onclick = () => $("fileIn").click();
$("fileIn").onchange = async e => {
  try {
    const d = JSON.parse(await e.target.files[0].text());
    if (!Array.isArray(d.items)) throw 0;
    if (confirm("Substituir os dados atuais pelo backup?")) { db = { items: d.items, budget: d.budget || 0 }; save(); render(); $("menu").hidden = true; }
  } catch { alert("Arquivo de backup inválido."); }
  e.target.value = "";
};
$("mClear").onclick = () => {
  if (confirm("Apagar TODAS as compras? Isso não pode ser desfeito.")) { db = { items: [], budget: 0 }; save(); render(); $("menu").hidden = true; }
};

render();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");
