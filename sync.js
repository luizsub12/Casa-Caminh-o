"use strict";
// Sincronização com Google Planilhas (via Apps Script). Vence a alteração mais recente de cada item.
const SKEY = "casaCaminhao.sync";
const fresh = () => ({ url: "", key: "", base: {}, pend: {}, cfgBase: null, cfgPend: null, cfgUpd: 0, last: 0 });
let st = (() => { try { return { ...fresh(), ...JSON.parse(localStorage.getItem(SKEY)) }; } catch { return fresh(); } })();
const stSave = () => { try { localStorage.setItem(SKEY, JSON.stringify(st)); } catch { } };
const connected = () => !!(st.url && st.key);
window.syncOn = connected;

const sig = p => JSON.stringify([p.id, p.item, p.date, p.cat, p.qty, p.price, p.budget, p.status, p.prio, p.buyer, p.notes]);
const cfgSig = () => JSON.stringify([db.budget, Object.entries(db.people).sort(), db.cats]);
const hhmm = t => new Date(t).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

function setState(kind, msg) {
  const b = $("syncState");
  b.hidden = !connected();
  b.textContent = kind === "busy" ? "☁️ ⟳" : kind === "ok" ? "☁️ ✓" : "☁️ ⚠️";
  $("syStatus").textContent = msg;
  $("syNow").hidden = $("syOff").hidden = !connected();
}

async function post(payload) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 30000);
  let j;
  try { j = await (await fetch(st.url, { method: "POST", body: JSON.stringify(payload), signal: ctl.signal })).json(); }
  catch (e) { throw new Error(e instanceof SyntaxError ? "LINK" : "NET"); }
  finally { clearTimeout(t); }
  if (j.error === "chave") throw new Error("KEY");
  if (j.error || !j.ok) throw new Error("SRV");
  return j;
}
const ERR = {
  NET: "Sem conexão. Seus dados estão salvos aqui e serão enviados depois.",
  LINK: "Link inválido ou sem permissão. No Apps Script, o acesso deve ser \"Qualquer pessoa\".",
  KEY: "Chave incorreta.",
  SRV: "O script do Google retornou um erro. Veja a aba Execuções no Apps Script."
};

let syncing = false, again = false, timer = 0;
async function syncNow() {
  if (!connected()) return;
  if (syncing) { again = true; return; }
  syncing = true; setState("busy", "Sincronizando…");
  try {
    // A hora da alteração é gravada na 1ª tentativa de envio e mantida se falhar (vale a edição mais recente, não a última sincronização).
    const now = Date.now(), sent = {};
    db.items.forEach(p => {
      const s = sig(p); sent[p.id] = s;
      if (st.base[p.id] !== s) { if (st.pend[p.id] !== s) { p.upd = now; st.pend[p.id] = s; } }
      else delete st.pend[p.id];
    });
    const del = Object.keys(st.base).filter(id => !(id in sent)).map(id => ({ id, upd: st.pend["d:" + id] ||= now }));
    const cs = cfgSig();
    if (st.cfgBase != null && st.cfgBase !== cs) { if (st.cfgPend !== cs) { st.cfgUpd = now; st.cfgPend = cs; } }
    stSave(); save(true);

    const res = await post({
      key: st.key, items: db.items, del,
      cfg: { budget: db.budget, people: { ...db.people }, cats: db.cats, upd: st.cfgUpd }
    });

    // O que mudou aqui durante o envio tem prioridade; o resto vem do servidor.
    const cfgFree = cfgSig() === cs;
    if (res.cfg && cfgFree) {
      db.budget = Math.max(0, +res.cfg.budget || 0); db.people = cleanPeople(res.cfg.people); db.cats = cleanCats(res.cfg.cats);
      st.cfgUpd = +res.cfg.upd || 0;
    }
    const remote = new Map(clean(Array.isArray(res.items) ? res.items : [], db.cats).map(p => [p.id, p]));
    const final = [], base = {}, local = new Set();
    for (const l of db.items) {
      local.add(l.id);
      if (sent[l.id] === undefined || sig(l) !== sent[l.id]) {
        final.push(l);
        if (sent[l.id] !== undefined) base[l.id] = sent[l.id];
      } else if (remote.has(l.id)) {
        const r = remote.get(l.id); final.push(r); base[l.id] = sig(r);
      }
    }
    for (const [id, r] of remote) {
      if (local.has(id)) continue;
      if (sent[id] !== undefined) base[id] = sent[id];
      else { final.push(r); base[id] = sig(r); }
    }
    db.items = final; save(true);
    if (res.cfg && cfgFree) st.cfgBase = cfgSig();
    st.base = base; st.pend = {}; st.cfgPend = null; st.last = Date.now(); stSave();
    render(); if (!$("catSheet").hidden) renderCats();
    setState("ok", "Sincronizado às " + hhmm(st.last) + ".");
  } catch (e) {
    setState("err", ERR[e.message] || ERR.SRV);
  } finally {
    syncing = false;
    if (again) { again = false; clearTimeout(timer); timer = setTimeout(syncNow, 1500); }
  }
}

window.__afterSave = () => {
  if (!connected()) return;
  if (syncing) { again = true; return; }
  clearTimeout(timer); timer = setTimeout(syncNow, 2000);
};

function openSync() {
  $("menu").hidden = true;
  $("syUrl").value = st.url; $("syKey").value = st.key;
  setState(connected() ? (st.last ? "ok" : "err") : "err", connected()
    ? (st.last ? "Última sincronização às " + hhmm(st.last) + "." : "Conectado. Aguardando a primeira sincronização.")
    : "Não conectado: os dados ficam só neste aparelho.");
  $("syncState").hidden = !connected();
  $("syncSheet").hidden = false;
}
$("mSync").onclick = openSync;
$("syncState").onclick = openSync;
$("syClose").onclick = () => $("syncSheet").hidden = true;
$("syNow").onclick = syncNow;
$("sySave").onclick = () => {
  const url = $("syUrl").value.trim(), key = $("syKey").value.trim();
  if (!/^https:\/\/script\.google\.com\/.+\/exec$/.test(url) || !key) {
    $("syStatus").textContent = "Informe o link completo (termina em /exec) e a chave."; return;
  }
  st = { ...fresh(), url, key }; stSave(); syncNow();
};
$("syOff").onclick = () => {
  if (!confirm("Desconectar? Os dados continuam neste aparelho e na planilha.")) return;
  st = fresh(); stSave(); setState("err", "Desconectado."); $("syncState").hidden = true;
};

$("syncState").hidden = !connected();
if (connected()) setTimeout(syncNow, 800);
document.addEventListener("visibilitychange", () => { if (!document.hidden) syncNow(); });
addEventListener("online", syncNow);
setInterval(() => { if (!document.hidden) syncNow(); }, 60000);
