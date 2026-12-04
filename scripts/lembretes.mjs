// Envia os lembretes diários (check-ins, garantia, preventiva) para os aparelhos cadastrados.
// Roda no GitHub Actions (.github/workflows/lembretes.yml) com a chave em FIREBASE_SERVICE_ACCOUNT.
// Teste local sem enviar nada: DADOS_JSON=exemplo.json node lembretes.mjs
const APP = 'https://jeancassiano19751975-arch.github.io/frota-motos/';
const DAY = 864e5, now = Date.now();
const fmtKm = n => Math.round(n).toLocaleString('pt-BR') + ' km';

/* ---------- mesmas regras do app ---------- */
const defCfg = () => ({ tol: 100, lembreteDias: 5, prevKm: 10000, prevAviso: 1000, tipos: {
  motor: { n: 'Motor', dias: 90, km: 3000, cks: '500, 1000, 1500', ob: '1000' },
  revisao: { n: 'Revisão', dias: 30, km: 1000, cks: '1000', ob: '1000' },
  preventiva: { n: 'Preventiva', dias: 30, km: 1000, cks: '', ob: '' },
  outro: { n: 'Outro', dias: 30, km: 1000, cks: '', ob: '' } } });
let CFG = defCfg();
const pendente = s => (s.cks || []).find(c => !c.feito);
const tipoN = s => (CFG.tipos[s.tipo] || { n: s.tipo }).n;
function resultado(s, c, km) { const d = km - (s.km + c.alvo), fora = Math.abs(d) > CFG.tol; return { d, risco: d > CFG.tol && c.ob, fora }; }
function garantia(s) {
  const dLeft = Math.ceil((s.t + s.gDias * DAY - now) / DAY), kmU = Math.max(s.km, ...(s.cks || []).filter(c => c.feito).map(c => c.feito.km));
  const kLeft = s.gKm ? s.km + s.gKm - kmU : Infinity;
  return { dLeft, risco: (s.cks || []).some(c => c.feito && resultado(s, c, c.feito.km).risco), ativa: dLeft > 0 && kLeft > 0 };
}
function situacao(m, servs) {
  const sv = servs.filter(s => s.moto === m.id).sort((a, b) => b.t - a.t);
  const regs = [m.kmCad]; sv.forEach(s => { regs.push({ km: s.km, t: s.t }); (s.cks || []).forEach(c => c.feito && regs.push(c.feito)); });
  const ultKm = regs.sort((a, b) => b.t - a.t)[0].km;
  const risco = sv.find(s => garantia(s).ativa && garantia(s).risco);
  const ab = sv.find(s => pendente(s) && (garantia(s).ativa || pendente(s).ob));
  let r = { n: 0 };
  if (risco) r = { n: 3, tipo: 'risco', s: risco };
  else if (ab) { const c = pendente(ab); r = { n: c.ob ? 2 : 1, tipo: 'ck', s: ab, c }; }
  if (m.prev) {
    const p = sv.find(s => s.tipo === 'preventiva'), base = p ? p.km : m.kmCad.km, alvo = base + CFG.prevKm, falta = alvo - ultKm;
    const pn = falta <= 0 ? 2 : falta <= CFG.prevAviso ? 1 : 0;
    if (pn > r.n || (pn && pn === r.n && !r.c)) r = { n: pn, tipo: 'prev', alvo, falta };
  }
  return r;
}
function texto(m, si) {
  if (si.tipo === 'risco') return { title: `${m.placa}: garantia em risco`, body: 'Um check-in obrigatório passou do km. Fale com a oficina.' };
  if (si.tipo === 'prev') return si.falta <= 0
    ? { title: `${m.placa}: revisão preventiva vencida`, body: `Passou dos ${fmtKm(CFG.prevKm)}. Traga na oficina para revisar e evitar quebra na rua.` }
    : { title: `${m.placa}: preventiva chegando`, body: `Faltam ${fmtKm(si.falta)} (aos ${fmtKm(si.alvo)}) pelo último km registrado.` };
  const alvo = fmtKm(si.s.km + si.c.alvo);
  return si.c.ob
    ? { title: `${m.placa}: não esqueça o check-in de ${si.c.alvo} km`, body: `Traga na oficina quando o painel marcar ${alvo}. Sem esse check-in há risco de perder a garantia.` }
    : { title: `${m.placa}: check-in de ${si.c.alvo} km chegando`, body: `Passe na oficina quando o painel marcar ${alvo}.` };
}

/* ---------- dados ---------- */
let admin, fdb;
async function carregar() {
  if (process.env.DADOS_JSON) {
    const fs = await import('node:fs');
    return JSON.parse(fs.readFileSync(process.env.DADOS_JSON, 'utf8'));
  }
  admin = (await import('firebase-admin')).default;
  admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
  fdb = admin.firestore();
  const all = async c => (await fdb.collection(c).get()).docs.map(d => ({ id: d.id, ...d.data() }));
  const cfg = await fdb.doc('config/geral').get();
  return { cfg: cfg.exists ? cfg.data() : null, frotas: await all('frotas'), motos: await all('motos'), servs: await all('servs'), tokens: await all('tokens') };
}

const dados = await carregar();
if (dados.cfg && dados.cfg.tipos) CFG = Object.assign(defCfg(), dados.cfg);
const diaHoje = Math.floor(now / DAY);
const repetirHoje = diaHoje % Math.max(1, CFG.lembreteDias) === 0;

if (process.env.TESTE === 'true') {
  const n = { title: 'Teste de notificação', body: 'Se você está vendo isso, os lembretes do Frota Motos estão funcionando neste aparelho.' };
  dados.testeMsgs = dados.tokens.map(t => ({ token: t.id, notification: n, webpush: { notification: { ...n, icon: APP + 'icons/icon-192.png', tag: 'teste', renotify: true }, fcmOptions: { link: APP } } }));
}
const porMoto = dados.motos.map(m => ({ m, si: situacao(m, dados.servs) })).filter(x => x.si.n > 0);
const msgs = [];
const webpush = (n, tag) => ({ notification: { ...n, icon: APP + 'icons/icon-192.png', badge: APP + 'icons/icon-192.png', tag, renotify: true }, fcmOptions: { link: APP } });

for (const tk of dados.tokens) {
  if (tk.role === 'mec') {
    const lista = porMoto.filter(x => x.si.n >= 2 || repetirHoje);
    if (!lista.length) continue;
    const urg = lista.filter(x => x.si.n >= 2).length;
    const n = { title: `${lista.length} moto${lista.length > 1 ? 's' : ''} precisa${lista.length > 1 ? 'm' : ''} voltar${urg ? ` · ${urg} urgente${urg > 1 ? 's' : ''}` : ''}`,
      body: lista.sort((a, b) => b.si.n - a.si.n).slice(0, 6).map(x => texto(x.m, x.si).title).join('\n') };
    msgs.push({ token: tk.id, notification: { title: n.title, body: n.body }, webpush: webpush(n, 'oficina-resumo') });
  } else if (tk.frota) {
    for (const x of porMoto.filter(x => x.m.frota === tk.frota && (x.si.n >= 2 || repetirHoje)).slice(0, 5)) {
      const n = texto(x.m, x.si);
      msgs.push({ token: tk.id, notification: n, webpush: webpush(n, 'moto-' + x.m.id) });
    }
  }
}

if (dados.testeMsgs) { msgs.length = 0; msgs.push(...dados.testeMsgs); console.log('MODO TESTE: só a notificação de teste'); }
console.log(`Motos com pendência: ${porMoto.length} · aparelhos: ${dados.tokens.length} · notificações: ${msgs.length} · lembrete de "a vencer" hoje: ${repetirHoje}`);
msgs.forEach(m => console.log(`- ${m.token.slice(0, 12)}… ${m.notification.title}`));

if (!admin || process.env.DRY_RUN) process.exit(0);
let ok = 0, apagados = 0;
for (let i = 0; i < msgs.length; i += 500) {
  const lote = msgs.slice(i, i + 500), r = await admin.messaging().sendEach(lote);
  ok += r.successCount;
  for (const [j, resp] of r.responses.entries()) {
    const code = resp.error?.code || '';
    if (code.includes('registration-token-not-registered') || code.includes('invalid-registration-token')) {
      await fdb.doc('tokens/' + lote[j].token).delete().catch(() => {}); apagados++;
    } else if (resp.error) console.error('Falhou:', code, resp.error.message);
  }
}
console.log(`Enviadas: ${ok} · aparelhos removidos (desinstalados): ${apagados}`);
