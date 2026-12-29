/* Noé Mémorable : le site, l'inscription par SMS et la page /admin.
   Démarrer : npm install, puis npm start.
   Réglages (variables d'environnement, ou fichier .env à côté de celui-ci) :
     ADMIN_PASSWORD  obligatoire pour ouvrir /admin, 12 caractères au moins
     DATA_DIR        où garder les numéros, les textes et les photos (data/ par défaut)
     PORT            3000 par défaut
     TRUST_PROXY     true, ou le nombre de proxies devant le site (1 par défaut) */
const fs = require('fs'), path = require('path'), crypto = require('crypto'), express = require('express');

try { process.loadEnvFile(path.join(__dirname, '.env')); } catch (_) { /* pas de fichier .env */ }
const MOT = process.env.ADMIN_PASSWORD || '';
const OUVERT = MOT.length >= 12;
const DONNEES = path.resolve(__dirname, process.env.DATA_DIR || 'data');
const PHOTOS = path.join(DONNEES, 'photos');
const PLATEFORMES = ['SPOTIFY', 'APPLE MUSIC', 'YOUTUBE MUSIC', 'TIDAL', 'DEEZER'];
const NOYAUX = ['or', 'rose', 'vert', 'lavande', 'h6', 'h7', 'h8', 'h9', 'h10', 'h11', 'h12', 'h13', 'h14', 'h15', 'h16', 'h17'];
const MEMBRANES = ['bleu', 'or', 'rose', 'vert', 'lavande', 'corail', 'perle', 'h8', 'h10', 'h11'];
const hasard = (a, b) => crypto.randomInt(a, b + 1);
/* une cellule neuve : un noyau encore jamais pris, une membrane, leur orientation */
function cellule(prises) {
  const pris = prises.map((b) => b.split('_')[0]), libres = NOYAUX.filter((n) => !pris.includes(n)), N = libres.length ? libres : NOYAUX;
  return [N[hasard(0, N.length - 1)], MEMBRANES[hasard(0, MEMBRANES.length - 1)], hasard(-60, 60), hasard(-18, 18), hasard(0, 1), 0, ''].join('_');
}
function bulleValable(b) {
  const p = String(b || '').split('_'); if (p.length === 1) return ['bleu', ...NOYAUX.slice(0, 4)].includes(p[0]);
  return p.length === 7 && ['bleu', 'corail', 'eau', ...NOYAUX].includes(p[0]) && MEMBRANES.includes(p[1]) && /^-?\d{1,3}_-?\d{1,3}_[01]_\d{1,3}_(jaune|orange|vert|bleu)?$/.test(p.slice(2).join('_'));
}
const ACCORD = 'OUI JE VEUX RECEVOIR LES NOUVELLES DE NOÉ MÉMORABLE PAR SMS';
const ATTENTE = 'BIENTÔT DISPONIBLE';

/* ---------- données ---------- */
fs.mkdirSync(PHOTOS, { recursive: true });
const chemin = (n) => path.join(DONNEES, n);
/* écriture en deux temps : une coupure ne peut pas laisser un fichier à moitié écrit */
function ecrire(nom, v) { const f = chemin(nom), t = f + '.tmp'; fs.writeFileSync(t, JSON.stringify(v, null, 2), { mode: 0o600 }); fs.renameSync(t, f); }
function lire(nom, depart) {
  if (!fs.existsSync(chemin(nom))) { const v = depart(); ecrire(nom, v); return v; }
  return JSON.parse(fs.readFileSync(chemin(nom), 'utf8')); /* un fichier abîmé arrête le démarrage, il n'est jamais remplacé en silence */
}
const contenu = lire('contenu.json', () => {
  const tailles = [[1920, 1000], [1200, 675], [800, 800], [800, 800]];
  tailles.forEach((_, i) => fs.copyFileSync(path.join(__dirname, 'depart', `image-${i + 1}.webp`), path.join(PHOTOS, `depart-${i + 1}.webp`)));
  return {
    prochainement: { texte: ATTENTE, bulle: '' },
    sorties: [{ id: 'un-monde-de-chalance', bulle: 'bleu', titre: ['UN MONDE', 'DE CHALANCE'], annee: '2026', liens: [
      ['SPOTIFY', 'https://open.spotify.com/intl-fr/album/0dpMMKNugix9IAmcQh0e5p'],
      ['APPLE MUSIC', 'https://music.apple.com/ch/album/un-monde-de-chalance/6830077040?l=fr-FR'],
      ['YOUTUBE MUSIC', 'https://music.youtube.com/watch?v=8j7Ey6i7dZI'],
      ['TIDAL', 'https://tidal.com/album/575505806/u'],
      ['DEEZER', 'https://link.deezer.com/s/34SKXNJQfEme9iwMZqvgM']] }],
    galerie: tailles.map(([w, h], i) => ({ id: `depart-${i + 1}.webp`, w, h })),
    photos: { listen: '', rejoindre: '' }
  };
});
const numeros = lire('numeros.json', () => []);
const secret = lire('secret.json', () => crypto.randomBytes(32).toString('hex'));

const prises = () => [contenu.prochainement, ...contenu.sorties].map((s) => s.bulle || '');
/* anciennes données : un morceau resté dans PROCHAINEMENT rejoint les sorties */
function migrer() {
  const p = contenu.prochainement;
  if (p.titre) {
    const morceau = p.titre.join(' ') !== 'PROCHAINEMENT';
    if (morceau) contenu.sorties = [{ id: identifiant(p.titre), titre: p.titre, annee: p.annee, texte: p.texte, bulle: p.bulle, liens: p.liens }, ...contenu.sorties];
    contenu.prochainement = { texte: morceau ? ATTENTE : p.texte, bulle: '' };
  }
  if (!contenu.prochainement.bulle) contenu.prochainement.bulle = cellule(prises());
}

/* ---------- vérification de ce qui est saisi ---------- */
class Refus extends Error {}
const propre = (t, max) => String(t ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().toLocaleUpperCase('fr').slice(0, max);
function verifSortie(b) {
  const titre = (Array.isArray(b.titre) ? b.titre : []).slice(0, 3).map((l) => propre(l, 24)).filter(Boolean);
  const liens = [];
  for (const n of PLATEFORMES) {
    const u = String((b.liens || {})[n] || '').trim(); if (!u) continue;
    let url; try { url = new URL(u); } catch (_) { throw new Refus(`LIEN ${n} INCOMPLET`); }
    if (url.protocol !== 'https:' || u.length > 500) throw new Refus(`LE LIEN ${n} DOIT COMMENCER PAR HTTPS`);
    liens.push([n, url.href]);
  }
  if (!titre.length) throw new Refus('AJOUTE UN TITRE');
  const s = { titre, annee: propre(b.annee, 12), texte: propre(b.texte, 60) || ATTENTE, bulle: bulleValable(b.bulle) ? b.bulle : cellule(prises()), liens };
  return s;
}
function identifiant(titre) {
  let d = titre.join(' ').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'sortie';
  if (!d.includes('-')) d = 'sortie-' + d; /* évite roue, galerie, rejoindre… */
  let id = d, n = 2; while (id === 'coming-soon' || contenu.sorties.some((s) => s.id === id)) id = d + '-' + n++;
  return id;
}
/* +41791234567 : format attendu par les services d'envoi de SMS */
function numero(t) {
  let n = String(t ?? '').replace(/\(0\)/g, '').replace(/[\s().\-/]/g, '');
  if (n.startsWith('00')) n = '+' + n.slice(2);
  if (/^07[4-9]\d{7}$/.test(n)) n = '+41' + n.slice(1); /* mobile suisse sans indicatif */
  if (n.startsWith('+41') && !/^\+417[4-9]\d{7}$/.test(n)) return null;
  if (n.startsWith('+33') && !/^\+33[67]\d{8}$/.test(n)) return null;
  return /^\+[1-9]\d{7,14}$/.test(n) ? n : null;
}

migrer(); ecrire('contenu.json', contenu);

/* ---------- serveur ---------- */
const app = express();
app.disable('x-powered-by');
const PROXY = (process.env.TRUST_PROXY || '1').trim();
app.set('trust proxy', PROXY === 'true' ? true : PROXY === 'false' ? false : /^\d+$/.test(PROXY) ? Number(PROXY) : PROXY);
app.use((q, r, suite) => { r.set({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'X-Frame-Options': 'SAMEORIGIN' }); suite(); });

/* limite d'essais par adresse */
function limite(max, minutes, message) {
  const vus = new Map();
  setInterval(() => { const n = Date.now(); for (const [k, v] of vus) if (v.fin < n) vus.delete(k); }, 60000).unref();
  const f = (q, r, suite) => {
    const n = Date.now(); let v = vus.get(q.ip); if (!v || v.fin < n) { v = { nb: 0, fin: n + minutes * 60000 }; vus.set(q.ip, v); }
    if (++v.nb > max) return r.status(429).json({ erreur: message }); suite();
  };
  f.oublier = (q) => vus.delete(q.ip); return f;
}

app.use('/fichiers', express.static(path.join(__dirname, 'public', 'fichiers'), { maxAge: '30d' }));
app.get('/favicon.ico', (q, r) => r.set('Cache-Control', 'public, max-age=86400').sendFile(path.join(__dirname, 'public', 'fichiers', 'icone-48.png')));
app.use('/photos', express.static(PHOTOS, { maxAge: '365d', immutable: true, index: false }));

const SITE = fs.readFileSync(path.join(__dirname, 'pages', 'site.html'), 'utf8');
const photo = (id) => (id ? '/photos/' + id : '');
app.get('/', (q, r) => {
  const c = { sorties: contenu.sorties, prochainement: { texte: contenu.prochainement.texte }, galerie: contenu.galerie.map((g) => ({ src: photo(g.id), w: g.w, h: g.h, credit: g.credit || '' })), photos: { listen: photo(contenu.photos.listen), rejoindre: photo(contenu.photos.rejoindre) } };
  r.set('Cache-Control', 'no-cache').type('html').send(SITE.replace('/*CONTENU*/null', () => JSON.stringify(c).replace(/</g, '\\u003c').replace(/\u2028|\u2029/g, ' ')));
});

app.post('/api/inscription', limite(40, 10, 'RÉESSAIE PLUS TARD'), express.json({ limit: '2kb' }), (q, r) => {
  const b = q.body || {};
  if (b.site) return r.json({ ok: true }); /* champ invisible rempli : c'est un robot */
  const n = numero(b.telephone); if (!n) return r.status(400).json({ erreur: 'NUMÉRO INCOMPLET' });
  if (!numeros.some((x) => x.numero === n)) {
    const nouveau = { id: crypto.randomUUID(), numero: n, date: new Date().toISOString(), accord: ACCORD };
    ecrire('numeros.json', [...numeros, nouveau]); numeros.push(nouveau);
  }
  r.json({ ok: true }); /* même réponse si le numéro y était déjà */
});

/* ---------- admin ---------- */
const admin = express.Router();
admin.use((q, r, suite) => {
  r.set({ 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', 'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; font-src 'self'; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'" });
  /* une autre page web ne peut pas agir à ta place */
  if (q.method !== 'GET' && q.get('X-Admin') !== '1') return r.status(403).json({ erreur: 'REFUSÉ' });
  suite();
});
admin.get('/', (q, r) => r.sendFile(path.join(__dirname, 'pages', 'admin.html')));
admin.get('/admin.js', (q, r) => r.sendFile(path.join(__dirname, 'pages', 'admin.js')));

const signer = (t) => crypto.createHmac('sha256', secret + MOT).update(t).digest('hex'); /* changer le mot de passe ferme toutes les sessions */
const egal = (a, b) => { const h = (x) => crypto.createHash('sha256').update(String(x)).digest(); return crypto.timingSafeEqual(h(a), h(b)); };
const JOURS = 7;
function connecte(q) {
  const m = /(?:^|;\s*)noe_admin=(\d+)\.([a-f0-9]{64})/.exec(q.headers.cookie || '');
  return OUVERT && !!m && +m[1] > Date.now() && egal(m[2], signer(m[1]));
}
const essais = limite(8, 15, 'TROP DE TENTATIVES\nRÉESSAIE DANS QUINZE MINUTES');
admin.post('/api/entrer', essais, express.json({ limit: '2kb' }), (q, r) => {
  if (!OUVERT) return r.status(503).json({ erreur: 'MOT DE PASSE PAS ENCORE CHOISI SUR LE SERVEUR' });
  if (!egal((q.body || {}).motdepasse, MOT)) return r.status(401).json({ erreur: 'MOT DE PASSE INCORRECT' });
  essais.oublier(q);
  const fin = String(Date.now() + JOURS * 864e5);
  r.cookie('noe_admin', fin + '.' + signer(fin), { httpOnly: true, sameSite: 'strict', secure: q.secure, path: '/admin', maxAge: JOURS * 864e5 }).json({ ok: true });
});
admin.post('/api/sortir', (q, r) => r.clearCookie('noe_admin', { path: '/admin' }).json({ ok: true }));

admin.use('/api', (q, r, suite) => (connecte(q) ? suite() : r.status(401).json({ erreur: 'RECONNECTE-TOI' })));
const json = express.json({ limit: '200kb' });
const etat = () => ({ ...contenu, numeros, plateformes: PLATEFORMES, noyaux: ['bleu', 'corail', 'eau', ...NOYAUX], membranes: MEMBRANES });
/* prépare la nouvelle version, l'écrit, et seulement ensuite la met en ligne */
function changer(modif) { ecrire('contenu.json', { ...contenu, ...modif }); Object.assign(contenu, modif); return etat(); }
const effacer = (id) => { if (id) fs.rm(path.join(PHOTOS, path.basename(id)), { force: true }, () => {}); };

admin.get('/api/etat', (q, r) => r.json(etat()));
admin.get('/api/cellule', (q, r) => r.json({ bulle: cellule(prises()) }));
/* texte de la bulle COMING SOON, toujours sur la roue */
admin.put('/api/prochainement', json, (q, r) => r.json(changer({ prochainement: { ...contenu.prochainement, texte: propre((q.body || {}).texte, 60) || ATTENTE } })));
/* nouvelle bulle : elle passe devant, et la cellule suivante est tirée d'avance */
admin.post('/api/sorties', json, (q, r) => {
  if (contenu.sorties.length >= 40) throw new Refus('40 SORTIES AU MAXIMUM');
  const s = verifSortie(q.body || {}), neuve = { id: identifiant(s.titre), ...s }, sorties = [neuve, ...contenu.sorties];
  r.json({ ...changer({ sorties, prochainement: { ...contenu.prochainement, bulle: cellule(sorties.map((x) => x.bulle)) } }), creee: neuve.id });
});
admin.put('/api/sorties/:id', json, (q, r) => {
  if (!contenu.sorties.some((s) => s.id === q.params.id)) throw new Refus('SORTIE INTROUVABLE');
  const neuve = { id: q.params.id, ...verifSortie(q.body || {}) };
  r.json(changer({ sorties: contenu.sorties.map((s) => (s.id === neuve.id ? neuve : s)) }));
});
admin.delete('/api/sorties/:id', (q, r) => r.json(changer({ sorties: contenu.sorties.filter((s) => s.id !== q.params.id) })));

admin.post('/api/photo/:place', express.raw({ type: ['image/jpeg', 'image/webp', 'image/png'], limit: '15mb' }), (q, r) => {
  const p = q.params.place, b = q.body; if (!['galerie', 'listen', 'rejoindre'].includes(p)) throw new Refus('EMPLACEMENT INCONNU');
  const type = !Buffer.isBuffer(b) || b.length < 16 ? '' : b.readUInt16BE(0) === 0xffd8 ? 'jpg' : b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP' ? 'webp' : b.readUInt32BE(0) === 0x89504e47 ? 'png' : '';
  if (!type) throw new Refus('FICHIER REFUSÉ\nIL FAUT UNE PHOTO');
  const w = Math.round(+q.query.w), h = Math.round(+q.query.h); if (!(w > 0 && h > 0 && w < 20000 && h < 20000)) throw new Refus('PHOTO ILLISIBLE');
  if (p === 'galerie' && contenu.galerie.length >= 100) throw new Refus('LE ZINE CONTIENT DÉJÀ 100 PHOTOS');
  const id = crypto.randomUUID() + '.' + type; fs.writeFileSync(path.join(PHOTOS, id), b);
  if (p === 'galerie') return r.json(changer({ galerie: [...contenu.galerie, { id, w, h }] }));
  const avant = contenu.photos[p]; const e = changer({ photos: { ...contenu.photos, [p]: id } }); effacer(avant); r.json(e);
});
admin.delete('/api/photo/:place', (q, r) => {
  const p = q.params.place; if (!['listen', 'rejoindre'].includes(p)) throw new Refus('EMPLACEMENT INCONNU');
  const avant = contenu.photos[p]; const e = changer({ photos: { ...contenu.photos, [p]: '' } }); effacer(avant); r.json(e);
});
admin.put('/api/galerie/ordre', json, (q, r) => {
  const ordre = Array.isArray(q.body) ? q.body : [], rang = (g) => { const i = ordre.indexOf(g.id); return i < 0 ? 1e9 : i; };
  r.json(changer({ galerie: [...contenu.galerie].sort((a, b) => rang(a) - rang(b)) }));
});
admin.put('/api/galerie/:id/credit', json, (q, r) => {
  const credit = propre((q.body || {}).credit, 80);
  r.json(changer({ galerie: contenu.galerie.map((g) => (g.id === q.params.id ? { ...g, credit } : g)) }));
});
admin.delete('/api/galerie/:id', (q, r) => {
  const g = contenu.galerie.find((x) => x.id === q.params.id); const e = changer({ galerie: contenu.galerie.filter((x) => x !== g) }); if (g) effacer(g.id); r.json(e);
});

admin.delete('/api/numeros/:id', (q, r) => {
  const i = numeros.findIndex((n) => n.id === q.params.id);
  if (i >= 0) { ecrire('numeros.json', numeros.filter((_, k) => k !== i)); numeros.splice(i, 1); }
  r.json(etat());
});
admin.get('/api/numeros.csv', (q, r) => {
  const l = numeros.map((n) => [n.numero, n.date.slice(0, 10), n.date.slice(11, 16), n.accord].map((x) => `"${String(x).replace(/"/g, '""')}"`).join(';'));
  r.attachment(`numeros-${new Date().toISOString().slice(0, 10)}.csv`).type('text/csv').send('\ufeff' + ['numero;date;heure_utc;accord', ...l].join('\r\n') + '\r\n');
});
app.use('/admin', admin);

app.use((q, r) => (q.method === 'GET' && q.accepts('html') && !path.extname(q.path) ? r.redirect('/') : r.status(404).json({ erreur: 'INTROUVABLE' })));
app.use((err, q, r, suite) => {
  if (r.headersSent) return suite(err);
  if (err instanceof Refus) return r.status(400).json({ erreur: err.message });
  if (err.status === 413) return r.status(413).json({ erreur: 'FICHIER TROP LOURD' });
  if (err.status && err.status < 500) return r.status(err.status).json({ erreur: 'DEMANDE ILLISIBLE' });
  console.error(err); r.status(500).json({ erreur: 'ENREGISTREMENT IMPOSSIBLE\nRÉESSAIE' });
});

const port = process.env.PORT || 3000;
app.listen(port, () => {
  console.log(`Site prêt sur le port ${port}. Données dans ${DONNEES}`);
  if (!OUVERT) console.warn('/admin est fermé : choisis ADMIN_PASSWORD (12 caractères au moins) dans les réglages du serveur.');
});
