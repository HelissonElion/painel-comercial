import {
  initializeApp, deleteApp, getAuth, initializeAuth, onAuthStateChanged, signInWithEmailAndPassword,
  signInWithPopup, GoogleAuthProvider, sendPasswordResetEmail, sendEmailVerification, signOut,
  createUserWithEmailAndPassword, inMemoryPersistence,
  getFirestore, doc, getDoc, setDoc, deleteDoc, collection, getDocs, addDoc, serverTimestamp,
  query, orderBy, limit
} from './firebase.js';
import { firebaseConfig, ADMIN_EMAIL } from './config.js';
import { mostrarDados } from './painel.js';

/* Não roda dentro de iframes de outros sites (proteção contra clickjacking). */
if (window.top !== window.self) { document.body.replaceChildren(); throw new Error('frame'); }

const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
auth.languageCode = 'pt-BR';
const db = getFirestore(app);
const VOLTA = location.origin + location.pathname;
const RE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PVS = {alexandre: 'Alexandre', peres: 'Peres', elizangela: 'Elizangela', guto: 'Guto',
  edicarlos: 'Edicarlos', 'maria-g': 'Maria G.', douglas: 'Douglas', fernando: 'Fernando'};

/* ---------------- utilidades de tela ---------------- */
const TELAS = ['tela-carregando', 'tela-login', 'tela-verificar', 'tela-negado', 'tela-app'];
function mostrar(id) { for (const t of TELAS) $('#' + t).hidden = t !== id; }
function aviso(el, texto, tipo = 'info') {
  if (!texto) { el.hidden = true; el.textContent = ''; return; }
  el.className = 'msg ' + tipo; el.textContent = texto; el.hidden = false;
}
async function ocupado(btn, fn) {
  btn.disabled = true;
  try { return await fn(); } finally { btn.disabled = false; }
}
const dataHora = (ts) => {
  const d = ts && typeof ts.toDate === 'function' ? ts.toDate() : (ts ? new Date(ts) : null);
  return d ? d.toLocaleString('pt-BR', {dateStyle: 'short', timeStyle: 'short'}) : '—';
};
function erroAuth(e) {
  const c = (e && e.code) || '';
  const m = {
    'auth/invalid-credential': 'E-mail ou senha incorretos.',
    'auth/wrong-password': 'E-mail ou senha incorretos.',
    'auth/user-not-found': 'E-mail ou senha incorretos.',
    'auth/invalid-email': 'E-mail inválido.',
    'auth/too-many-requests': 'Muitas tentativas. Aguarde alguns minutos ou redefina a senha.',
    'auth/user-disabled': 'Este acesso foi desativado.',
    'auth/network-request-failed': 'Sem conexão. Verifique a internet e tente de novo.',
    'auth/popup-blocked': 'O navegador bloqueou a janela do Google. Libere pop-ups para este site.',
    'auth/email-already-in-use': 'Este e-mail já tem conta. Use "Esqueci minha senha" para criar uma senha nova.',
    'auth/weak-password': 'Senha fraca. Use pelo menos 8 caracteres.',
    'auth/password-does-not-meet-requirements': 'A senha não atende aos requisitos (mínimo 8 caracteres).',
    'auth/account-exists-with-different-credential': 'Este e-mail já entra de outra forma. Use e-mail e senha.',
    'auth/unauthorized-domain': 'Este endereço não está autorizado no Firebase.',
    'auth/operation-not-allowed': 'Este tipo de login não está ativado.'
  };
  return m[c] || 'Não foi possível concluir. ' + (c ? '(' + c + ')' : '');
}
const cancelouPopup = (e) => ['auth/popup-closed-by-user', 'auth/cancelled-popup-request', 'auth/user-cancelled'].includes(e && e.code);

/* ---------------- login ---------------- */
function formLogin(qual) {
  $('#f-login').hidden = qual !== 'login';
  $('#f-reset').hidden = qual !== 'reset';
  $('#f-cadastro').hidden = qual !== 'cadastro';
}
$('#l-esqueci').addEventListener('click', () => { $('#r-email').value = $('#l-email').value; aviso($('#r-msg')); formLogin('reset'); });
$('#l-primeiro').addEventListener('click', () => { $('#c-email').value = $('#l-email').value; aviso($('#c-msg')); formLogin('cadastro'); });
$$('[data-voltar]').forEach((b) => b.addEventListener('click', () => formLogin('login')));

$('#f-login').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const email = $('#l-email').value.trim(), senha = $('#l-senha').value;
  if (!RE_EMAIL.test(email) || !senha) { aviso($('#l-erro'), 'Informe e-mail e senha.', 'err'); return; }
  aviso($('#l-erro'));
  ocupado($('#l-entrar'), async () => {
    try { await signInWithEmailAndPassword(auth, email, senha); $('#l-senha').value = ''; }
    catch (e) { aviso($('#l-erro'), erroAuth(e), 'err'); }
  });
});

$('#l-google').addEventListener('click', () => {
  aviso($('#l-erro'));
  ocupado($('#l-google'), async () => {
    try { await signInWithPopup(auth, new GoogleAuthProvider()); }
    catch (e) { if (!cancelouPopup(e)) aviso($('#l-erro'), erroAuth(e), 'err'); }
  });
});

$('#f-reset').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const email = $('#r-email').value.trim();
  if (!RE_EMAIL.test(email)) { aviso($('#r-msg'), 'Informe um e-mail válido.', 'err'); return; }
  ocupado($('#r-enviar'), async () => {
    try {
      await sendPasswordResetEmail(auth, email, {url: VOLTA});
      aviso($('#r-msg'), 'Se houver uma conta com este e-mail, o link chega em alguns minutos. Confira também o spam.', 'ok');
    } catch (e) { aviso($('#r-msg'), erroAuth(e), 'err'); }
  });
});

$('#f-cadastro').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const email = $('#c-email').value.trim(), s1 = $('#c-senha').value, s2 = $('#c-senha2').value;
  if (!RE_EMAIL.test(email)) { aviso($('#c-msg'), 'Informe um e-mail válido.', 'err'); return; }
  if (s1.length < 8) { aviso($('#c-msg'), 'A senha precisa ter pelo menos 8 caracteres.', 'err'); return; }
  if (s1 !== s2) { aviso($('#c-msg'), 'As senhas não são iguais.', 'err'); return; }
  ocupado($('#c-criar'), async () => {
    try {
      await createUserWithEmailAndPassword(auth, email, s1);
      $('#c-senha').value = $('#c-senha2').value = '';
    } catch (e) { aviso($('#c-msg'), erroAuth(e), 'err'); }
  });
});

/* ---------------- confirmação de e-mail ---------------- */
$('#v-ja').addEventListener('click', () => ocupado($('#v-ja'), async () => {
  const u = auth.currentUser; if (!u) return;
  await u.reload();
  if (!u.emailVerified) { aviso($('#v-msg'), 'Ainda não aparece como confirmado. Clique no link do e-mail e tente de novo.', 'err'); return; }
  await u.getIdToken(true);
  entrar(u);
}));
$('#v-reenviar').addEventListener('click', () => ocupado($('#v-reenviar'), async () => {
  try { await sendEmailVerification(auth.currentUser, {url: VOLTA}); aviso($('#v-msg'), 'Link reenviado. Confira também o spam.', 'ok'); }
  catch (e) { aviso($('#v-msg'), erroAuth(e), 'err'); }
}));

/* ---------------- sair ---------------- */
$$('[data-sair]').forEach((b) => b.addEventListener('click', async () => {
  try { await signOut(auth); } finally { location.replace(VOLTA); }
}));

/* ---------------- estado de autenticação ---------------- */
let usuario = null, ehAdmin = false, perfil = {papel: 'gestor', pv: ''};
const verificacaoEnviada = new Set();
onAuthStateChanged(auth, (u) => {
  if (!u) { usuario = null; formLogin('login'); mostrar('tela-login'); return; }
  entrar(u);
});

async function entrar(u) {
  usuario = u;
  const email = (u.email || '').toLowerCase();
  if (!u.emailVerified) {
    $('#v-email').textContent = email;
    aviso($('#v-msg'));
    if (!verificacaoEnviada.has(u.uid)) {
      verificacaoEnviada.add(u.uid);
      sendEmailVerification(u, {url: VOLTA}).catch(() => aviso($('#v-msg'), 'Não conseguimos enviar o link agora. Use "Reenviar o link".', 'err'));
    }
    mostrar('tela-verificar');
    return;
  }
  ehAdmin = email === ADMIN_EMAIL;
  perfil = {papel: 'gestor', pv: ''};
  if (!ehAdmin) {
    let a = null;
    try { const s = await getDoc(doc(db, 'acessos', email)); a = s.exists() ? s.data() : null; } catch (e) { a = null; }
    if (!a || (a.papel !== 'gestor' && !(a.papel === 'promotor' && PVS[a.pv]))) { $('#n-email').textContent = email; mostrar('tela-negado'); return; }
    perfil = {papel: a.papel, pv: a.pv || ''};
  }
  $('#u-email').textContent = email;
  $('#u-admin').hidden = !ehAdmin;
  $('#u-admin').textContent = 'Administrador';
  if (!ehAdmin) { $('#u-admin').hidden = false; $('#u-admin').textContent = perfil.papel === 'gestor' ? 'Gestor' : 'Promotor: ' + PVS[perfil.pv]; }
  vista('painel');
  mostrar('tela-app');
  carregarDados();
}

function vista(v) {
  $('#vista-painel').hidden = v !== 'painel';
  $('#vista-admin').hidden = v !== 'admin';
  $('#b-painel').hidden = v !== 'admin';
  $('#b-admin').hidden = !ehAdmin || v === 'admin';
  window.scrollTo(0, 0);
}
$('#b-painel').addEventListener('click', () => vista('painel'));
$('#b-admin').addEventListener('click', () => { vista('admin'); carregarAdmin(); });

/* ---------------- dados do painel ---------------- */
async function carregarDados() {
  const promotor = perfil.papel === 'promotor';
  const ref = promotor ? doc(db, 'pv', perfil.pv) : doc(db, 'dados', 'painel');
  try {
    const s = await getDoc(ref);
    if (!s.exists()) { $('#sem-dados').hidden = false; $('#conteudo').hidden = true; $('#sem-dados-txt').textContent = 'A rotina automática ainda não publicou os números.'; return; }
    const d = s.data();
    const json = JSON.parse(d.json || '{}');
    $('#sem-dados').hidden = true; $('#conteudo').hidden = false;
    $('#atualizado').textContent = 'Última atualização: ' + dataHora(d.atualizadoEm) + '.';
    mostrarDados(json, promotor ? {papel: 'promotor', pv: PVS[perfil.pv]} : {papel: 'gestor', pv: ''});
  } catch (e) {
    $('#sem-dados').hidden = false; $('#conteudo').hidden = true;
    $('#sem-dados-txt').textContent = e && e.code === 'permission-denied' ? 'Seu acesso foi removido ou ainda não foi liberado.' : 'Não foi possível carregar os dados. Tente recarregar a página.';
  }
}

/* ---------------- administração ---------------- */
async function registrar(acao, alvo) {
  try { await addDoc(collection(db, 'log'), {acao, alvo: alvo || '', por: usuario.email.toLowerCase(), em: serverTimestamp()}); } catch (e) { /* histórico é opcional */ }
}

async function carregarAdmin() {
  await Promise.all([listarAcessos(), mostrarInfoDados(), listarLog()]);
}

const descreverPapel = (a) => (a.papel === 'gestor' ? 'Painel completo' : a.papel === 'promotor' ? 'Só ' + (PVS[a.pv] || a.pv) : '—');

async function listarAcessos() {
  const tb = $('#t-acessos');
  tb.replaceChildren();
  try {
    const qs = await getDocs(query(collection(db, 'acessos'), orderBy('email')));
    if (qs.empty) { const td = tb.insertRow().insertCell(); td.colSpan = 5; td.textContent = 'Nenhum e-mail liberado ainda.'; return; }
    qs.forEach((d) => {
      const a = d.data(), tr = tb.insertRow();
      const c1 = tr.insertCell(); c1.textContent = a.email; c1.className = 'mono';
      tr.insertCell().textContent = a.nome || '—';
      tr.insertCell().textContent = descreverPapel(a);
      tr.insertCell().textContent = dataHora(a.criadoEm);
      const c5 = tr.insertCell();
      const conv = document.createElement('button'); conv.type = 'button'; conv.className = 'btn link'; conv.textContent = 'Reenviar convite';
      conv.addEventListener('click', () => ocupado(conv, async () => {
        try { await convidar(a.email); aviso($('#a-msg'), 'Convite reenviado para ' + a.email + '.', 'ok'); }
        catch (e) { aviso($('#a-msg'), erroAuth(e), 'err'); }
      }));
      const rem = document.createElement('button'); rem.type = 'button'; rem.className = 'btn dng'; rem.textContent = 'Remover';
      rem.style.marginLeft = '10px';
      rem.addEventListener('click', () => remover(a.email, rem));
      c5.append(conv, rem);
    });
  } catch (e) {
    const td = tb.insertRow().insertCell(); td.colSpan = 5; td.textContent = 'Não foi possível listar os acessos (' + (e.code || e.message) + ').';
  }
}

function senhaAleatoria() {
  const b = new Uint8Array(24); crypto.getRandomValues(b);
  return btoa(String.fromCharCode(...b)) + 'aA1!';
}

/* Cria a conta (se ainda não existir) numa instância separada, para não deslogar o administrador,
   e envia o e-mail para a pessoa definir a própria senha. */
async function convidar(email) {
  const sec = initializeApp(firebaseConfig, 'convite-' + Date.now());
  try {
    const sa = initializeAuth(sec, {persistence: inMemoryPersistence});
    try { await createUserWithEmailAndPassword(sa, email, senhaAleatoria()); await signOut(sa); }
    catch (e) { if (e.code !== 'auth/email-already-in-use') throw e; }
  } finally { await deleteApp(sec); }
  await sendPasswordResetEmail(auth, email, {url: VOLTA});
}

const sincronizarPapel = () => { $('#a-pv-fld').hidden = $('#a-papel').value !== 'promotor'; };
$('#a-papel').addEventListener('change', sincronizarPapel);
sincronizarPapel();

$('#f-add').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const email = $('#a-email').value.trim().toLowerCase(), nome = $('#a-nome').value.trim().slice(0, 80);
  const papel = $('#a-papel').value, pv = papel === 'promotor' ? $('#a-pv').value : '';
  if (!RE_EMAIL.test(email)) { aviso($('#a-msg'), 'Informe um e-mail válido.', 'err'); return; }
  if (email === ADMIN_EMAIL) { aviso($('#a-msg'), 'Este é o e-mail do administrador; ele já tem acesso.', 'info'); return; }
  if (papel === 'promotor' && !PVS[pv]) { aviso($('#a-msg'), 'Escolha de qual promotor são os números.', 'err'); return; }
  ocupado($('#a-add'), async () => {
    try {
      const dadosAcesso = {email, nome, papel, criadoEm: serverTimestamp(), criadoPor: usuario.email.toLowerCase()};
      if (pv) dadosAcesso.pv = pv;
      await setDoc(doc(db, 'acessos', email), dadosAcesso);
      await registrar('liberou acesso (' + descreverPapel({papel, pv}) + ')', email);
      let txt = 'Acesso liberado para ' + email + ' (' + descreverPapel({papel, pv}).toLowerCase() + ').';
      if ($('#a-convite').checked) {
        try { await convidar(email); txt += ' Enviamos um e-mail para a pessoa criar a senha.'; }
        catch (e) { txt += ' O convite por e-mail falhou (' + erroAuth(e) + '). A pessoa pode usar "Primeiro acesso" ou "Entrar com Google".'; }
      } else txt += ' A pessoa pode usar "Primeiro acesso" ou "Entrar com Google".';
      aviso($('#a-msg'), txt, 'ok');
      $('#a-email').value = ''; $('#a-nome').value = '';
      listarAcessos(); listarLog();
    } catch (e) { aviso($('#a-msg'), 'Não foi possível liberar (' + (e.code || e.message) + ').', 'err'); }
  });
});

async function remover(email, btn) {
  if (!confirm('Remover o acesso de ' + email + '? A pessoa deixa de ver os números imediatamente.')) return;
  await ocupado(btn, async () => {
    try {
      await deleteDoc(doc(db, 'acessos', email));
      await registrar('removeu acesso', email);
      aviso($('#a-msg'), 'Acesso de ' + email + ' removido.', 'ok');
      listarAcessos(); listarLog();
    } catch (e) { aviso($('#a-msg'), 'Não foi possível remover (' + (e.code || e.message) + ').', 'err'); }
  });
}

async function listarLog() {
  const el = $('#l-log');
  try {
    const qs = await getDocs(query(collection(db, 'log'), orderBy('em', 'desc'), limit(40)));
    el.replaceChildren();
    if (qs.empty) { el.textContent = 'Nada registrado ainda.'; return; }
    qs.forEach((d) => {
      const a = d.data(), linha = document.createElement('div');
      const b = document.createElement('b'); b.textContent = dataHora(a.em);
      linha.append(b, document.createTextNode(' · ' + a.acao + (a.alvo ? ': ' + a.alvo : '')));
      el.append(linha);
    });
  } catch (e) { el.textContent = 'Histórico indisponível.'; }
}

async function mostrarInfoDados() {
  try {
    const s = await getDoc(doc(db, 'dados', 'painel'));
    $('#d-info').textContent = s.exists()
      ? 'Última atualização: ' + dataHora(s.data().atualizadoEm) + ' (' + (s.data().origem || 'rotina automática') + ').'
      : 'A rotina automática ainda não publicou os números.';
  } catch (e) { $('#d-info').textContent = '—'; }
}
