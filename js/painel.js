/* Cálculos e desenho do painel comparativo 2026 × 2025 */

const MESES_N = ['JANEIRO','FEVEREIRO','MARCO','ABRIL','MAIO','JUNHO','JULHO','AGOSTO','SETEMBRO','OUTUBRO','NOVEMBRO','DEZEMBRO'];
const MES = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const ABR = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
const ORDEM_PV = ['Alexandre','Elizangela','Guto','Edicarlos','Peres','Maria G.','Douglas','Fernando'];
const MENOR_MELHOR = new Set(['dwg','r_dwg','canc','r_canc','falta','r_falta','churn','saida_r']);
const REAIS = new Set(['entrada_r','saida_r','saldo_r','r_novos','r_upg','r_timipro','r_dwg','r_canc','r_falta','comissao']);
const CENTAVOS = new Set(['entrada_r','saida_r','saldo_r']);   // valores brutos e saldo com centavos, como na planilha
const r2 = (n) => Math.round(n * 100) / 100;
const entradaBruta = (o, s = '') => o['r_upg' + s] + o['r_novos' + s] + o['r_timipro' + s];
const saidaBruta = (o, s = '') => o['r_dwg' + s] + o['r_canc' + s] + o['r_falta' + s];
const EMPRESA_PV = (pv) => (/^(Douglas|Fernando)/i.test(pv) ? '62i' : 'DFi');
const nf0 = new Intl.NumberFormat('pt-BR', {maximumFractionDigits: 0});
const nf1 = new Intl.NumberFormat('pt-BR', {minimumFractionDigits: 1, maximumFractionDigits: 1});
const nf2 = new Intl.NumberFormat('pt-BR', {minimumFractionDigits: 2, maximumFractionDigits: 2});

/* ---------- leitura da aba ResumoMensalDFi-62i (valores formatados) ---------- */
export function lerAba(v) {
  const norm = (s) => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim().toUpperCase();
  const num = (s) => {
    if (s == null) return null;
    let t = String(s).trim();
    if (!t) return null;
    const pct = t.endsWith('%');
    t = t.replace(/R\$/g, '').replace(/[\s %]/g, '').replace(/\./g, '').replace(',', '.');
    const n = parseFloat(t);
    return isNaN(n) ? null : (pct ? n / 100 : n);
  };
  const campos = {
    ENTRADA: {'UPG.': 'upg', 'R$ UPG': 'r_upg', 'R$ DIFERENCA': 'r_upg', 'NOVOS': 'novos', 'R$ NOVOS': 'r_novos', 'TIMIPRO': 'timipro', 'R$ TIMIPRO': 'r_timipro', 'HUBSPOT': 'hubspot'},
    SAIDA: {'DWG.': 'dwg', 'R$ DWG.': 'r_dwg', 'DIFERENCA': 'r_dwg', 'CANC.': 'canc', 'SOL. CANC.': 'canc', 'R$ CANC.': 'r_canc', 'R$ CANCELA': 'r_canc', 'FALTA PGTO': 'falta', 'R$ FALTA PGTO': 'r_falta', 'TT CLIENT. ATIV.': 'tt'}
  };
  const regs = new Map();
  for (let i = 0; i < v.length; i++) {
    const t = norm((v[i] || [])[1]);
    const m = t.match(/-\s*([A-Z]+)\s+(\d{4})\s*-\s*(ENTRADA|SAIDA)/);
    if (!m) continue;
    const mes = MESES_N.indexOf(m[1]) + 1;
    if (!mes) continue;
    const ano = Number(m[2]), tipo = m[3];
    const col = {};
    (v[i + 1] || []).map(norm).forEach((h, k) => { const f = campos[tipo][h]; if (f && !(f in col)) col[f] = k; });
    for (let j = i + 2; j < v.length; j++) {
      const row = v[j] || [];
      const pv = String(row[0] == null ? '' : row[0]).trim();
      if (!pv || /^TOTAL/i.test(pv) || pv === 'PV') break;
      const key = ano + '|' + mes + '|' + pv;
      if (!regs.has(key)) regs.set(key, {ano, mes, pv, empresa: /^(Douglas|Fernando)/i.test(pv) ? '62i' : 'DFi'});
      const r = regs.get(key);
      for (const [f, k] of Object.entries(col)) { const n = num(row[k]); if (n != null) r[f] = n; }
    }
  }
  const cols = ['ano','mes','pv','empresa','hubspot','upg','r_upg','novos','r_novos','timipro','r_timipro','dwg','r_dwg','canc','r_canc','falta','r_falta','tt'];
  return [...regs.values()].map((r) => Object.fromEntries(cols.map((c) => [c, r[c] == null ? null : r[c]])));
}

/* ---------- cálculos ---------- */
function periodoDe(p, linhas2026) {
  const pres = [...new Set((linhas2026 || []).map((r) => r.mes))].sort((a, b) => a - b);
  const ult = pres.length ? pres[pres.length - 1] : 12;
  const v = p.visao || 'mes';
  let ms;
  if (v === 'ano') ms = pres.length ? pres : [1,2,3,4,5,6,7,8,9,10,11,12];
  else if (v === 'tri') { const t = Number(p.tri) || Math.ceil(ult / 3); ms = [3 * t - 2, 3 * t - 1, 3 * t]; }
  else ms = [Number(p.mes) || ult];
  const tem26 = ms.some((m) => pres.includes(m));
  return {v, ms, usa: tem26 ? ms.filter((m) => pres.includes(m)) : ms, tem26, pres, ult};
}

/* Promotor com janela própria de comparação (entrou na empresa durante 2025).
   Na comparação individual dele (filtro do promotor, login dele, linha dele nas tabelas) 2026 e
   2025 usam só os meses da janela (de..ate); fora dela não há base de comparação em 2025.
   Os totais da empresa continuam com todos os meses. */
const JANELA_PV = {'Fernando': {de: 8, ate: 10}};   // Fernando entrou em agosto de 2025; compara agosto a outubro
const naJanela = (j, m) => m >= j.de && m <= j.ate;
function janelaPv(pv, usa) {
  const j = JANELA_PV[pv];
  if (!j) return {usa, sem25: false, restrito: false, entrada: null};
  const c = usa.filter((m) => naJanela(j, m));
  if (!c.length) return {usa, sem25: true, restrito: false, entrada: j.de, ate: j.ate};
  return {usa: c, sem25: false, restrito: c.length !== usa.length, entrada: j.de, ate: j.ate};
}
const textoEntrada = (pv, w) => {
  const jan = MES[w.entrada - 1] + ' a ' + MES[w.ate - 1];
  const inteira = w.usa.length === w.ate - w.entrada + 1;
  return pv + ' entrou em ' + MES[w.entrada - 1] + ' de 2025: a comparação dele usa só ' + jan + ', nos dois anos' + (w.sem25
    ? '. Este período está fora dessa janela, então não há base de comparação em 2025.'
    : inteira ? '.' : ' (neste período: ' + faixa(w.usa) + ').');
};

const valorCom = (tab, ano, pv, mes) => {
  const v = tab && tab[ano] && tab[ano][pv] ? tab[ano][pv][mes] : null;
  return v == null || !(Number(v) > 0) ? null : Number(v);
};
const pvsCom = (d, p) => {
  const todos = new Set();
  for (const ano of Object.keys(d.comissao || {})) for (const pv of Object.keys(d.comissao[ano] || {})) todos.add(pv);
  return [...todos].filter((pv) => (p.empresa === 'todas' || !p.empresa || EMPRESA_PV(pv) === p.empresa) && (!p.pv || pv === p.pv));
};

function calcMeses(l25, l26, p, d, foco) {
  const emp = p.empresa || 'todas', pv = p.pv || '';
  const F = ['novos','r_novos','upg','r_upg','timipro','r_timipro','dwg','r_dwg','canc','r_canc','falta','r_falta','tt'];
  const acc = new Map();
  const jan = foco ? JANELA_PV[foco] : null;
  for (const r of [...(l25 || []), ...(l26 || [])]) {
    if (emp !== 'todas' && r.empresa !== emp) continue;
    if (pv && r.pv !== pv) continue;
    if (jan && r.ano === 2025 && !naJanela(jan, r.mes)) continue;   // 2025 fora da janela dele: sem base
    const k = r.ano + '-' + r.mes;
    if (!acc.has(k)) acc.set(k, Object.assign({ano: r.ano, mes: r.mes}, Object.fromEntries(F.map((f) => [f, 0]))));
    const a = acc.get(k);
    for (const f of F) a[f] += Number(r[f]) || 0;
  }
  return [...acc.values()].sort((x, y) => x.ano - y.ano || x.mes - y.mes).map((a) => {
    const o = {...a};
    o.saldo = a.upg + a.timipro - a.dwg + a.novos - a.canc - a.falta;
    o.entrada_r = entradaBruta(a);
    o.saida_r = saidaBruta(a);
    o.saldo_r = o.entrada_r - o.saida_r;
    o.churn = a.tt ? (a.canc + a.falta) / a.tt * 100 : null;
    let c = null;
    for (const q of pvsCom(d, p)) { const v = valorCom(d.comissao, String(a.ano), q, String(a.mes)); if (v != null) c = (c || 0) + v; }
    o.comissao = c;
    for (const f of Object.keys(o)) if (f !== 'ano' && f !== 'mes' && o[f] != null) o[f] = r2(o[f]);
    return o;
  });
}

function calcComissao(d, p, per, foco) {
  const linhaPv = (pv, w) => {
    const ms = w.usa.filter((m) => (per.tem26 ? valorCom(d.comissao, '2026', pv, String(m)) != null : true));
    if (!ms.length) return null;
    const soma = (tab, ano) => { let t = null; for (const m of ms) { const v = valorCom(tab, ano, pv, String(m)); if (v != null) t = (t || 0) + v; } return t; };
    const v26 = per.tem26 ? soma(d.comissao, '2026') : null, v25 = w.sem25 ? null : soma(d.comissao, '2025'), meta = per.tem26 ? soma(d.meta, '2026') : null;
    if (v26 == null && v25 == null) return null;
    return {pv, v26, v25, meta, janela: w};
  };
  const linhas = [], cheias = [];
  for (const pv of pvsCom(d, p)) {
    const r = linhaPv(pv, janelaPv(pv, per.usa));               // linha do promotor: janela dele
    if (r) linhas.push(r);
    const c = linhaPv(pv, {usa: per.usa, sem25: false});        // total da empresa: todos os meses
    if (c) cheias.push(c);
  }
  const pos = (pv) => { const i = ORDEM_PV.indexOf(pv); return i < 0 ? 99 : i; };
  linhas.sort((a, b) => pos(a.pv) - pos(b.pv));
  // Visão de um promotor só: o total é a linha dele. Visão geral: total da empresa com todos os meses.
  const base = foco ? linhas : cheias;
  const tot = (f) => base.reduce((t, r) => (r[f] == null ? t : (t || 0) + r[f]), null);
  const total = {pv: 'Total geral', v26: tot('v26'), v25: tot('v25'), meta: tot('meta')};
  for (const r of [...linhas, total]) {
    r.delta = r.v26 != null && r.v25 ? Math.round((r.v26 - r.v25) / Math.abs(r.v25) * 1000) / 10 : null;
    r.pct = r.v26 != null && r.meta ? r.v26 / r.meta * 100 : null;
  }
  return {linhas, total};
}

/* Churn de um mês = (cancelamentos + falta) ÷ clientes ativos do mês.
   Churn de um período = média dos churns mensais, só nos meses que têm clientes ativos. */
const churnMes = (r) => { const tt = Number(r.tt) || 0; return tt > 0 ? ((Number(r.canc) || 0) + (Number(r.falta) || 0)) / tt * 100 : null; };
function churnMedio(rows) {
  const cs = rows.map(churnMes).filter((c) => c != null);
  return cs.length ? cs.reduce((a, b) => a + b, 0) / cs.length : null;
}

function calcPeriodo(meses, per) {
  const nomes = [['entrada_r','Entrada bruta (R$)'],['saida_r','Saída bruta (R$)'],['saldo_r','Saldo líquido (R$)'],['saldo','Saldo de contratos'],['novos','Clientes novos'],['r_novos','R$ novos'],['upg','Upgrades'],['r_upg','R$ upgrades (diferença)'],['timipro','TIMIPRO'],['r_timipro','R$ TIMIPRO'],['dwg','Downgrades'],['r_dwg','R$ downgrades (diferença)'],['canc','Cancelamentos'],['r_canc','R$ cancelamentos'],['falta','Falta de pagamento'],['r_falta','R$ falta de pagamento'],['tt','Clientes ativos (fim do período)'],['churn','Churn médio mensal (%)']];
  const val = (ano, f) => {
    if (ano === 2026 && !per.tem26) return null;
    if (ano === 2025 && per.sem25) return null;
    const rows = meses.filter((r) => r.ano === ano && per.usa.includes(r.mes));
    if (!rows.length) return null;
    const soma = (c) => rows.reduce((s, r) => s + (Number(r[c]) || 0), 0);
    const ultimo = rows.reduce((a, r) => (r.mes > a.mes ? r : a));
    if (f === 'tt') return ultimo.tt || null;
    if (f === 'churn') return churnMedio(rows);
    return soma(f);
  };
  return nomes.map(([metrica, nome]) => {
    let a = val(2026, metrica), b = val(2025, metrica);
    const dec = metrica === 'churn' || CENTAVOS.has(metrica) ? 100 : 1;
    if (a != null) a = Math.round(a * dec) / dec;
    if (b != null) b = Math.round(b * dec) / dec;
    let delta = null;
    if (a != null && b != null) delta = metrica === 'churn' ? Math.round((a - b) * 100) / 100 : (b ? Math.round((a - b) / Math.abs(b) * 1000) / 10 : null);
    return {metrica, nome, v2026: a, v2025: b, delta};
  });
}

function calcPromotores(l25, l26, p, per) {
  const emp = p.empresa || 'todas', so = p.pv || '';
  const F = ['novos','r_novos','upg','r_upg','timipro','r_timipro','dwg','r_dwg','canc','r_canc','falta','r_falta'];
  const por = new Map();
  const janelas = new Map();
  const janela = (pv) => { if (!janelas.has(pv)) janelas.set(pv, janelaPv(pv, per.usa)); return janelas.get(pv); };
  for (const [ano, linhas] of [[2026, l26], [2025, l25]]) {
    for (const r of linhas || []) {
      const w = janela(r.pv);
      if (!w.usa.includes(r.mes)) continue;
      if (ano === 2025 && w.sem25) continue;
      if (ano === 2026 && !per.tem26) continue;
      if (emp !== 'todas' && r.empresa !== emp) continue;
      if (so && r.pv !== so) continue;
      if (!por.has(r.pv)) por.set(r.pv, {pv: r.pv, empresa: r.empresa});
      const o = por.get(r.pv), s = ano === 2026 ? '_26' : '_25';
      for (const f of F) o[f + s] = (o[f + s] || 0) + (Number(r[f]) || 0);
      if (o['ttm' + s] == null || r.mes >= o['ttm' + s]) { o['ttm' + s] = r.mes; o['tt' + s] = Number(r.tt) || 0; }
      const ch = churnMes(r);
      if (ch != null) { o['chs' + s] = (o['chs' + s] || 0) + ch; o['chn' + s] = (o['chn' + s] || 0) + 1; }
    }
  }
  const out = [...por.values()].map((o) => {
    for (const s of ['_26', '_25']) {
      if (o['ttm' + s] == null) { for (const f of F.concat(['tt','saldo','entrada_r','saida_r','saldo_r','churn'])) o[f + s] = null; continue; }
      o['saldo' + s] = o['upg' + s] + o['timipro' + s] - o['dwg' + s] + o['novos' + s] - o['canc' + s] - o['falta' + s];
      o['entrada_r' + s] = r2(entradaBruta(o, s));
      o['saida_r' + s] = r2(saidaBruta(o, s));
      o['saldo_r' + s] = r2(o['entrada_r' + s] - o['saida_r' + s]);
      o['churn' + s] = o['chn' + s] ? r2(o['chs' + s] / o['chn' + s]) : null;
      for (const f of ['r_novos','r_upg','r_timipro','r_dwg','r_canc','r_falta']) o[f + s] = Math.round(o[f + s]);
      delete o['ttm' + s]; delete o['chs' + s]; delete o['chn' + s];
    }
    o.janela = janela(o.pv);
    return o;
  });
  const pos = (pv) => { const i = ORDEM_PV.indexOf(pv); return i < 0 ? 99 : i; };
  return out.sort((a, b) => pos(a.pv) - pos(b.pv) || a.pv.localeCompare(b.pv));
}

/* ---------- formatação ---------- */
const fmt = (m, v) => {
  if (v == null || isNaN(v)) return '—';
  if (m === 'churn') return nf2.format(v) + '%';
  if (REAIS.has(m)) return (v < 0 ? '−' : '') + 'R$ ' + (CENTAVOS.has(m) ? nf2 : nf0).format(Math.abs(v));
  return nf0.format(v);
};
const fmtD = (m, d) => {
  if (d == null || isNaN(d)) return 'sem base';
  const s = d > 0 ? '+' : d < 0 ? '−' : '';
  return m === 'churn' ? s + nf2.format(Math.abs(d)) + ' p.p.' : s + nf1.format(Math.abs(d)) + '%';
};
const tom = (m, d) => (d == null || d === 0 ? '' : ((d > 0) !== MENOR_MELHOR.has(m) ? 'good' : 'bad'));
const faixa = (ms) => (ms.length === 1 ? MES[ms[0] - 1] : ABR[ms[0] - 1].toLowerCase() + '–' + ABR[ms[ms.length - 1] - 1].toLowerCase());

/* ---------- tabelas no celular: cada célula leva o nome da coluna (vira cartão via CSS) ---------- */
function rotular(t) {
  const hs = [...t.querySelectorAll('thead th')].map((h) => h.textContent.trim());
  // "25" / "2025" sozinho herda o nome da coluna anterior ("Novos 26" -> "Novos 25")
  const nomes = hs.map((h, i) => (/^(20)?25$/.test(h) && i > 0 ? hs[i - 1].replace(/\b2026\b/, '2025').replace(/\b26\b/, '25') : h));
  for (const tr of t.tBodies[0] ? t.tBodies[0].rows : []) {
    let k = 0;
    for (const td of tr.cells) {
      const n = nomes[k] || '';
      if (td.dataset.label !== n) td.dataset.label = n;
      k += td.colSpan || 1;
    }
  }
}
for (const t of document.querySelectorAll('table.tab')) {
  rotular(t);
  if (t.tBodies[0]) new MutationObserver(() => rotular(t)).observe(t.tBodies[0], {childList: true});
}

/* ---------- estado e controles ---------- */
const CHAVE = 'painel-comercial:filtros';
let dados = null;              // {s2025:[], s2026:[]}
let params = {visao: 'mes', empresa: 'todas', pv: '', metrica: 'saldo_r'};
try { Object.assign(params, JSON.parse(localStorage.getItem(CHAVE) || '{}')); } catch (e) { /* sem armazenamento */ }
const salvar = () => { try { localStorage.setItem(CHAVE, JSON.stringify(params)); } catch (e) { /* ignora */ } };
const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);

let ligado = false;
function ligarControles() {
  if (ligado) return; ligado = true;
  $$('.segb').forEach((b) => b.addEventListener('click', () => set({visao: b.dataset.visao})));
  $('#sel-mes').addEventListener('change', (e) => set({mes: Number(e.target.value)}));
  $('#sel-tri').addEventListener('change', (e) => set({tri: Number(e.target.value)}));
  $('#sel-emp').addEventListener('change', (e) => set({empresa: e.target.value}));
  $('#sel-pv').addEventListener('change', (e) => set({pv: e.target.value || ''}));
  $('#sel-met').addEventListener('change', (e) => set({metrica: e.target.value}));
  let t; window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(desenhar, 150); });
}
function set(p) { Object.assign(params, p); salvar(); desenhar(); }

let modo = {papel: 'gestor', pv: ''};
export function mostrarDados(d, m) {
  dados = d;
  modo = m || {papel: 'gestor', pv: ''};
  const promotor = modo.papel === 'promotor';
  if (promotor) { params.empresa = 'todas'; params.pv = ''; }
  $$('.so-gestor').forEach((e) => { e.hidden = promotor; });
  $$('.so-promotor').forEach((e) => { e.hidden = !promotor; });
  $('#sec-graficos').classList.toggle('um', promotor);
  $('#titulo-painel').textContent = promotor ? 'Seu desempenho: ' + modo.pv + ' · 2026 × 2025' : 'Comparativo comercial 2026 × 2025';
  $('#com-titulo').textContent = promotor ? 'Sua comissão no período' : 'Comissão no período';
  $('#com-lbl').textContent = promotor ? 'Sua comissão (R$)' : 'Comissão geral (R$)';
  ligarControles();
  const pvs = [...new Set([...(d.s2025 || []), ...(d.s2026 || [])].map((r) => r.pv))]
    .sort((a, b) => { const i = ORDEM_PV.indexOf(a), j = ORDEM_PV.indexOf(b); return (i < 0 ? 99 : i) - (j < 0 ? 99 : j) || a.localeCompare(b); });
  const sel = $('#sel-pv');
  sel.replaceChildren(new Option('Todos os promotores', ''), ...pvs.map((p) => new Option(p, p)));
  if (params.pv && !pvs.includes(params.pv)) params.pv = '';
  desenhar();
}

function desenhar() {
  if (!dados) return;
  const l25 = dados.s2025 || [], l26 = dados.s2026 || [];
  const per = periodoDe(params, l26);
  const parcial = per.tem26 && per.usa.length !== per.ms.length;
  // visão de um promotor só (filtro ou login dele): aplica a janela de comparação dele
  const foco = (modo.papel === 'promotor' ? modo.pv : params.pv) || '';
  const jf = janelaPv(foco, per.usa);
  if (jf.entrada) Object.assign(per, {usa: jf.usa, sem25: jf.sem25, entrada: jf.entrada, ate: jf.ate});
  const meses = calcMeses(l25, l26, params, dados, jf.entrada ? foco : '');
  const periodo = calcPeriodo(meses, per);
  const promotores = calcPromotores(l25, l26, params, per);
  const linha = (m) => periodo.find((r) => r.metrica === m);

  // controles
  $$('.segb').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.visao === per.v)));
  const sm = $('#sel-mes'); sm.hidden = per.v !== 'mes'; sm.value = String(Number(params.mes) || per.ult);
  const st = $('#sel-tri'); st.hidden = per.v !== 'tri'; st.value = String(Number(params.tri) || Math.ceil(per.ult / 3));
  $('#lbl-ano').hidden = per.v !== 'ano';
  $('#sel-emp').value = params.empresa || 'todas';
  $('#sel-pv').value = params.pv || '';
  $('#sel-met').value = params.metrica || 'saldo_r';
  $('#aviso-parcial').hidden = !parcial || !!jf.entrada;
  $('#aviso-sem26').hidden = per.tem26;
  $('#aviso-2025').hidden = !per.usa.some((m) => m <= 6) || !!jf.entrada;
  const ae = $('#aviso-entrada');
  if (ae) { ae.hidden = !jf.entrada || (!jf.sem25 && !jf.restrito); if (!ae.hidden) ae.textContent = textoEntrada(foco, jf); }
  // nas tabelas da visão geral: avisa quando a linha de algum promotor usa outra janela
  const notas = promotores.filter((r) => r.janela && r.janela.entrada && (r.janela.sem25 || r.janela.restrito)).map((r) => textoEntrada(r.pv, r.janela));
  $$('.nota-entrada').forEach((el) => { el.hidden = !!jf.entrada || !notas.length; el.textContent = notas.join(' '); });

  // resumo
  const T = {
    'per-label': per.v === 'ano' ? (per.usa.length > 1 ? ABR[per.usa[0] - 1].toLowerCase() + '–' + ABR[per.usa[per.usa.length - 1] - 1].toLowerCase() : faixa(per.usa)) + ' (acumulado)' : per.v === 'tri' ? Math.ceil(per.ms[0] / 3) + 'º trimestre' : faixa(per.ms),
    'per-meses': faixa(per.usa),
    't-saldo': fmt('saldo_r', linha('saldo_r').v2026), 't-saldo-d': fmtD('saldo_r', linha('saldo_r').delta),
    't-novos': fmt('novos', linha('novos').v2026), 't-novos-d': fmtD('novos', linha('novos').delta),
    't-churn26': fmt('churn', linha('churn').v2026), 't-churn25': fmt('churn', linha('churn').v2025)
  };
  $$('[data-t]').forEach((el) => { el.textContent = T[el.dataset.t] ?? '—'; });

  // cartões
  $$('[data-kv]').forEach((el) => { const m = el.dataset.kv; el.textContent = fmt(m, linha(m).v2026); });
  $$('[data-kvs]').forEach((el) => { const v = linha(el.dataset.kvs).v2026; el.textContent = v == null ? '—' : nf0.format(Math.abs(v)); });
  $$('[data-kv25]').forEach((el) => { const m = el.dataset.kv25; el.textContent = fmt(m, linha(m).v2025); });
  $$('[data-kd]').forEach((el) => {
    const m = el.dataset.kd, r = linha(m);
    el.classList.remove('good', 'bad');
    el.textContent = fmtD(m, r.delta) + ' vs 2025';
    const t = tom(m, r.delta); if (t) el.classList.add(t);
  });

  // tabela de indicadores
  const tb = $('#t-metricas'); tb.replaceChildren();
  for (const r of periodo) {
    const tr = tb.insertRow();
    tr.insertCell().textContent = r.nome;
    const a = tr.insertCell(); a.className = 'y26'; a.textContent = fmt(r.metrica, r.v2026);
    tr.insertCell().textContent = fmt(r.metrica, r.v2025);
    const c = tr.insertCell(); c.textContent = fmtD(r.metrica, r.delta); const t = tom(r.metrica, r.delta); if (t) c.className = t === 'good' ? 'g' : 'b';
  }

  // tabela de promotores
  const tp = $('#t-promotores'); tp.replaceChildren();
  for (const r of promotores) {
    const tr = tp.insertRow();
    tr.insertCell().textContent = r.pv;
    for (const m of ['novos','upg','canc','falta','entrada_r','saida_r','saldo_r','churn']) {
      const a = tr.insertCell(); a.className = 'y26'; a.textContent = fmt(m, r[m + '_26']);
      tr.insertCell().textContent = fmt(m, r[m + '_25']);
    }
  }
  if (!promotores.length) { const td = tp.insertRow().insertCell(); td.colSpan = 17; td.textContent = 'Sem dados de promotores neste período.'; }

  desenharMensal(meses, per);
  desenharComissao(per);
  desenharTendencia(meses, per);
  desenharHalteres(promotores);
}

/* Entradas e saídas brutas mês a mês (respeita empresa e promotor; o período não filtra) */
function desenharMensal(meses, per) {
  const tb = $('#t-mensal');
  if (!tb) return;
  tb.replaceChildren();
  const de = (ano, m) => meses.find((r) => r.ano === ano && r.mes === m);
  const cel = (tr, ano, r, f) => { const c = tr.insertCell(); if (ano === 2026) c.className = 'y26'; c.textContent = r ? fmt(f, r[f]) : '—'; };
  const linha = (nome, a, b, tot) => {
    const tr = tb.insertRow(); if (tot) tr.className = 'tot';
    tr.insertCell().textContent = nome;
    for (const f of ['entrada_r', 'saida_r', 'saldo_r']) cel(tr, 2026, a, f);
    for (const f of ['entrada_r', 'saida_r', 'saldo_r']) cel(tr, 2025, b, f);
  };
  let n = 0;
  for (let m = 1; m <= 12; m++) {
    const a = de(2026, m), b = de(2025, m);
    if (!a && !b) continue;
    linha(MES[m - 1][0].toUpperCase() + MES[m - 1].slice(1), a, b, false);
    n++;
  }
  if (!n) { const td = tb.insertRow().insertCell(); td.colSpan = 7; td.textContent = 'Sem dados para estes filtros.'; return; }
  // acumulado nos meses que 2026 já tem, nos dois anos (mesma base de comparação do resto do painel);
  // promotor com janela própria: só os meses da janela dele
  let base = per.pres.length ? per.pres : [1,2,3,4,5,6,7,8,9,10,11,12];
  const jb = per.entrada ? {de: per.entrada, ate: per.ate} : null;
  if (jb && base.some((m) => naJanela(jb, m))) base = base.filter((m) => naJanela(jb, m));
  const soma = (ano) => {
    const rs = meses.filter((r) => r.ano === ano && base.includes(r.mes));
    if (!rs.length) return null;
    const o = {entrada_r: 0, saida_r: 0, saldo_r: 0};
    for (const r of rs) for (const f of Object.keys(o)) o[f] += Number(r[f]) || 0;
    for (const f of Object.keys(o)) o[f] = r2(o[f]);
    return o;
  };
  linha('Acumulado ' + faixa(base), soma(2026), soma(2025), true);
}

function desenharComissao(per) {
  const temCom = dados.comissao && Object.keys(dados.comissao).length;
  $('#sec-comissao').hidden = !temCom;
  if (!temCom) return;
  const foco = (modo.papel === 'promotor' ? modo.pv : params.pv) || '';
  const c = calcComissao(dados, params, per, foco), t = c.total;
  const pct = (v) => (v == null ? '—' : nf1.format(v) + '%');
  const V = {v26: fmt('comissao', t.v26), v25: fmt('comissao', t.v25), meta: fmt('comissao', t.meta), pct: pct(t.pct),
    'pct-txt': t.pct == null ? 'Sem meta para comparar' : (t.pct >= 100 ? 'Meta batida' : 'Faltam ' + fmt('comissao', t.meta - t.v26) + ' para a meta')};
  $$('[data-com]').forEach((el) => {
    const k = el.dataset.com;
    if (k === 'delta') {
      el.classList.remove('good', 'bad');
      el.textContent = fmtD('comissao', t.delta) + ' vs 2025';
      const tt = tom('comissao', t.delta); if (tt) el.classList.add(tt);
    } else el.textContent = V[k] ?? '—';
  });
  const linha = (tb, nome, r, tot) => {
    const tr = tb.insertRow(); if (tot) tr.className = 'tot';
    tr.insertCell().textContent = nome;
    const a = tr.insertCell(); a.className = 'y26'; a.textContent = fmt('comissao', r.v26);
    tr.insertCell().textContent = fmt('comissao', r.v25);
    const d = tr.insertCell(); d.textContent = fmtD('comissao', r.delta); const tt = tom('comissao', r.delta); if (tt) d.className = tt === 'good' ? 'g' : 'b';
    tr.insertCell().textContent = fmt('comissao', r.meta);
    const p = tr.insertCell(); p.textContent = pct(r.pct); if (r.pct != null) p.className = r.pct >= 100 ? 'g' : 'b';
  };
  const tb = $('#t-comissao'); tb.replaceChildren();
  for (const r of c.linhas) linha(tb, r.pv, r, false);
  if (c.linhas.length) linha(tb, 'Total geral', t, true);
  else { const td = tb.insertRow().insertCell(); td.colSpan = 6; td.textContent = 'Sem comissões lançadas neste período.'; }
  // promotor: mês a mês do ano
  const tm = $('#t-comissao-mes'); tm.replaceChildren();
  const pv = modo.pv;
  for (let m = 1; m <= 12; m++) {
    const antes = JANELA_PV[pv] && !naJanela(JANELA_PV[pv], m);   // 2025 fora da janela do promotor: sem base
    const v26 = valorCom(dados.comissao, '2026', pv, String(m)), v25 = antes ? null : valorCom(dados.comissao, '2025', pv, String(m)), meta = valorCom(dados.meta, '2026', pv, String(m));
    if (v26 == null && v25 == null) continue;
    const r = {v26, v25, meta, delta: v26 != null && v25 ? Math.round((v26 - v25) / v25 * 1000) / 10 : null, pct: v26 != null && meta ? v26 / meta * 100 : null};
    linha(tm, MES[m - 1][0].toUpperCase() + MES[m - 1].slice(1), r, false);
  }
}

function desenharTendencia(meses, per) {
  const el = $('#g-trend');
  el.replaceChildren();
  if (!window.d3) { el.textContent = 'Carregando gráfico…'; setTimeout(desenhar, 300); return; }
  const d3 = window.d3;
  const m = params.metrica || 'saldo_r';
  const W = Math.max(260, el.clientWidth), H = W < 520 ? 240 : W > 1100 ? 340 : 300, ml = W < 520 ? 50 : 64, mr = 16, mt = 16, mb = 30;
  const s = (ano) => meses.filter((r) => r.ano === ano).map((r) => ({mes: r.mes, v: r[m]})).filter((p) => p.v != null);
  const s25 = s(2025), s26 = s(2026);
  const all = s25.concat(s26).map((p) => p.v);
  const x = d3.scalePoint().domain(d3.range(1, 13)).range([ml, W - mr]).padding(0.4);
  const y = d3.scaleLinear().domain([Math.min(0, d3.min(all) ?? 0), Math.max(1, d3.max(all) ?? 1)]).nice().range([H - mb, mt]);
  const svg = d3.select(el).append('svg').attr('height', H).attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img').attr('aria-label', 'Linha mensal do indicador em 2026 e 2025');
  const step = x.step();
  svg.append('g').selectAll('rect').data(per.ms).join('rect').attr('x', (mm) => x(mm) - step / 2).attr('width', step).attr('y', mt).attr('height', H - mb - mt).attr('fill', 'var(--band)');
  const ty = y.ticks(5);
  svg.append('g').selectAll('line').data(ty).join('line').attr('x1', ml).attr('x2', W - mr).attr('y1', (t) => y(t)).attr('y2', (t) => y(t)).attr('stroke', 'var(--grid)');
  svg.append('g').selectAll('text').data(ty).join('text').attr('x', ml - 8).attr('y', (t) => y(t) + 4).attr('text-anchor', 'end').text((t) => (m === 'churn' ? nf1.format(t) + '%' : REAIS.has(m) ? (Math.abs(t) >= 1000 ? nf0.format(t / 1000) + ' mil' : nf0.format(t)) : nf0.format(t)));
  const fino = W < 520;
  svg.append('g').selectAll('text').data(d3.range(1, 13)).join('text').attr('x', (mm) => x(mm)).attr('y', H - 8).attr('text-anchor', 'middle').text((mm) => (fino ? ABR[mm - 1][0] : ABR[mm - 1]));
  if (y.domain()[0] < 0) svg.append('line').attr('x1', ml).attr('x2', W - mr).attr('y1', y(0)).attr('y2', y(0)).attr('stroke', 'var(--axis)');
  const ln = d3.line().x((p) => x(p.mes)).y((p) => y(p.v));
  svg.append('path').datum(s25).attr('d', ln).attr('fill', 'none').attr('stroke', 'var(--s25)').attr('stroke-width', 2.5).attr('stroke-dasharray', '5 4');
  svg.append('path').datum(s26).attr('d', ln).attr('fill', 'none').attr('stroke', 'var(--s26)').attr('stroke-width', 3);
  svg.append('g').selectAll('circle').data(s25).join('circle').attr('cx', (p) => x(p.mes)).attr('cy', (p) => y(p.v)).attr('r', 3.5).attr('fill', 'var(--panel)').attr('stroke', 'var(--s25)').attr('stroke-width', 2);
  svg.append('g').selectAll('circle').data(s26).join('circle').attr('cx', (p) => x(p.mes)).attr('cy', (p) => y(p.v)).attr('r', 4.5).attr('fill', 'var(--s26)');
  const tip = document.createElement('div'); tip.className = 'tip'; tip.hidden = true; el.appendChild(tip);
  svg.append('g').selectAll('rect').data(d3.range(1, 13)).join('rect').attr('x', (mm) => x(mm) - step / 2).attr('width', step).attr('y', 0).attr('height', H).attr('fill', 'transparent')
    .on('pointerenter pointermove', (ev, mm) => {
      const a = s26.find((p) => p.mes === mm), b = s25.find((p) => p.mes === mm);
      tip.replaceChildren();
      const h = document.createElement('b'); h.textContent = MES[mm - 1]; tip.append(h);
      for (const [lab, p] of [['2026', a], ['2025', b]]) { const l = document.createElement('div'); l.textContent = lab + ': ' + (p ? fmt(m, p.v) : '—'); tip.append(l); }
      tip.hidden = false;
      tip.style.left = Math.min(Math.max(0, x(mm) + 12), W - 150) + 'px'; tip.style.top = '8px';
    })
    .on('pointerleave', () => { tip.hidden = true; });
}

function desenharHalteres(promotores) {
  const el = $('#g-dumb');
  el.replaceChildren();
  const m = params.metrica || 'saldo_r';
  const rows = promotores.map((r) => ({pv: r.pv, a: r[m + '_26'], b: r[m + '_25']})).filter((r) => r.a != null || r.b != null).sort((p, q) => (q.a ?? -Infinity) - (p.a ?? -Infinity));
  if (!rows.length) { el.textContent = 'Sem dados de promotores neste período.'; return; }
  const vals = rows.flatMap((r) => [r.a, r.b]).filter((v) => v != null);
  const lo = Math.min(0, ...vals), hi = Math.max(...vals, lo + 1);
  const pos = (v) => ((v - lo) / (hi - lo)) * 100;
  for (const r of rows) {
    const row = document.createElement('div'); row.className = 'dbr';
    const n = document.createElement('div'); n.className = 'dbn'; n.textContent = r.pv;
    const trk = document.createElement('div'); trk.className = 'trk';
    if (r.a != null && r.b != null) {
      const l = document.createElement('div'); l.className = 'ln';
      const t = tom(m, r.a - r.b);
      l.style.left = Math.min(pos(r.a), pos(r.b)) + '%'; l.style.width = Math.abs(pos(r.a) - pos(r.b)) + '%';
      l.style.background = t === 'good' ? 'var(--ok)' : t === 'bad' ? 'var(--bad)' : 'var(--s25)';
      trk.append(l);
    }
    if (r.b != null) { const o = document.createElement('div'); o.className = 'dot'; o.style.left = pos(r.b) + '%'; o.style.border = '2px solid var(--s25)'; o.style.background = 'var(--panel)'; trk.append(o); }
    if (r.a != null) { const o = document.createElement('div'); o.className = 'dot'; o.style.left = pos(r.a) + '%'; o.style.background = 'var(--s26)'; trk.append(o); }
    const v = document.createElement('div'); v.className = 'dbv';
    const b1 = document.createElement('b'); b1.textContent = fmt(m, r.a); v.append(b1, document.createTextNode(' · ' + fmt(m, r.b)));
    row.append(n, trk, v); el.append(row);
  }
}
