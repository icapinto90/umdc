const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const e_ = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const PAGES = ['numeros', 'prochainement', 'sorties', 'galerie'];
let E = null;

/* ---------- messages et appels ---------- */
let minuteur;
function dire(texte, non) { const d = $('#dit'); clearTimeout(minuteur); d.className = non ? 'non' : ''; d.textContent = texte; if (texte) minuteur = setTimeout(() => { d.textContent = ''; }, non ? 6000 : 2600); }
async function appel(methode, route, corps, type) {
  const o = { method: methode, headers: { 'X-Admin': '1' } };
  if (corps !== undefined) { o.headers['Content-Type'] = type || 'application/json'; o.body = type ? corps : JSON.stringify(corps); }
  let r; try { r = await fetch('/admin/api/' + route, o); } catch (_) { throw new Error('CONNEXION PERDUE\nRÉESSAIE'); }
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && route !== 'entrer' && E) { E = null; montrerPorte(); }
  if (!r.ok) throw new Error(j.erreur || 'ENREGISTREMENT IMPOSSIBLE\nRÉESSAIE');
  return j;
}
async function faire(fn, ok) { try { const r = await fn(); if (ok) dire(ok); return r; } catch (x) { dire(x.message, true); return null; } }

/* supprimer demande deux clics */
function deuxClics(b, fn) {
  let t; const mot = b.textContent;
  b.addEventListener('click', (e) => {
    e.preventDefault();
    if (b.classList.contains('sur')) { clearTimeout(t); return fn(); }
    b.classList.add('sur'); b.textContent = 'CONFIRMER'; t = setTimeout(() => { b.classList.remove('sur'); b.textContent = mot; }, 4000);
  });
}

/* ---------- entrée ---------- */
function montrerPorte() { $('#cadre').hidden = true; $('#porte').hidden = false; $('[name=motdepasse]').focus(); }
function ouvrir(etat) { E = etat; dire(''); $('#porte').hidden = true; $('#cadre').hidden = false; numeros(); prochainement(); sorties(); galerie(); page(); }
$('#entrer').onsubmit = async (e) => {
  e.preventDefault(); const c = $('[name=motdepasse]');
  if (await faire(() => appel('POST', 'entrer', { motdepasse: c.value }))) { c.value = ''; const s = await faire(() => appel('GET', 'etat')); if (s) ouvrir(s); }
};
$('#sortir').onclick = async () => { if (await faire(() => appel('POST', 'sortir'))) { E = null; modifs.clear(); location.reload(); } };

/* ---------- rubriques ---------- */
function page() {
  const h = PAGES.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'numeros';
  PAGES.forEach((p) => { $('#p-' + p).hidden = p !== h; });
  $$('[data-page]').forEach((b) => { const ici = b.dataset.page === h; b.classList.toggle('fluo', ici); ici ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); });
}
$$('[data-page]').forEach((b) => { b.onclick = () => { location.hash = b.dataset.page; }; });
addEventListener('hashchange', page);

/* prévient avant de fermer si une rubrique n'est pas enregistrée */
const modifs = new Set();
addEventListener('beforeunload', (e) => { if (modifs.size) e.preventDefault(); });

/* ---------- numéros ---------- */
const beau = (n) => (n.startsWith('+41') ? n.replace(/^(\+41)(\d\d)(\d{3})(\d\d)(\d\d)$/, '$1 $2 $3 $4 $5') : n.startsWith('+33') ? n.replace(/^(\+33)(\d)(\d\d)(\d\d)(\d\d)(\d\d)$/, '$1 $2 $3 $4 $5 $6') : n);
function numeros() {
  const L = [...E.numeros].reverse(), p = $('#p-numeros');
  $('#combien').textContent = L.length || '';
  p.innerHTML = `<p class="gros">${L.length}</p><p class="sous" style="margin-top:20px">${L.length > 1 ? 'PERSONNES DANS LA LISTE' : L.length ? 'PERSONNE DANS LA LISTE' : 'LES NUMÉROS ARRIVENT ICI DÈS QUE LA PREMIÈRE PERSONNE REJOINT LA LISTE'}</p>` + (L.length ? `
<div class="actions"><a class="ell" href="/admin/api/numeros.csv" download>TÉLÉCHARGER LA LISTE</a><button class="ell" id="copier">COPIER LES NUMÉROS</button></div>
<ul class="liste">${L.map((n) => `<li><span>${e_(beau(n.numero))}</span><time datetime="${e_(n.date)}">${new Date(n.date).toLocaleDateString('fr-CH', { day: 'numeric', month: 'long', year: 'numeric' }).toLocaleUpperCase('fr')}</time><button class="petit" data-id="${e_(n.id)}" aria-label="Supprimer ${e_(n.numero)}">SUPPRIMER</button></li>`).join('')}</ul>` : '');
  if (!L.length) return;
  $('#copier').onclick = () => faire(() => navigator.clipboard.writeText(L.map((n) => n.numero).join('\n')), 'NUMÉROS COPIÉS');
  $$('[data-id]', p).forEach((b) => deuxClics(b, async () => { const s = await faire(() => appel('DELETE', 'numeros/' + b.dataset.id), 'NUMÉRO SUPPRIMÉ'); if (s) { E = s; numeros(); } }));
}

/* ---------- formulaire d'une sortie ---------- */
/* cellule : noyau, enveloppe, angle du noyau, angle de l'enveloppe, miroir, teinte, surlignage */
const lireCel = (b) => { const [n, m, a, c, r, t, f] = b.split('_'); return { n, m: m || n, a: +a || 0, c: +c || 0, r: r === '1' ? 1 : 0, t: +t || 0, f: f || '' }; };
const codeCel = (o) => [o.n, o.m, o.a, o.c, o.r, o.t, o.f].join('_');
const boule = (b) => { const o = lireCel(b), im = (f, st) => `<img src="/fichiers/${f}.webp" alt="" draggable="false" style="${st}">`; return `<span class="boule">${o.n === 'perle' ? '' : im(o.n + '_n', `transform:rotate(${o.a}deg) scaleX(${o.r ? -1 : 1});filter:${o.t ? `hue-rotate(${o.t}deg)` : 'none'}`)}${im(o.m + '_m', `transform:rotate(${o.c}deg)`)}</span>`; };
const NOMS = { bleu: 'BLEU', orange: 'ORANGE', vert: 'VERT', jaune: 'JAUNE' };
const ton = (b) => { const o = lireCel(b); return o.f || TON[o.n] || 'bleu'; };
const TON = { bleu: 'jaune', rose: 'jaune', lavande: 'jaune', h9: 'jaune', h10: 'jaune', h13: 'jaune', h16: 'jaune', h7: 'orange', h12: 'orange', h14: 'orange', h8: 'vert', h17: 'vert', corail: 'orange', eau: 'vert' };
const PLACE = [['SPOTIFY', /(^|\.)spotify\.(com|link)$/], ['APPLE MUSIC', /(^|\.)(music|itunes)\.apple\.com$/], ['YOUTUBE MUSIC', /(^|\.)(youtube\.com|youtu\.be)$/], ['TIDAL', /(^|\.)tidal\.com$/], ['DEEZER', /(^|\.)(deezer\.com|deezer\.page\.link)$/]];
function formulaire(s, neuf) {
  const d = Object.fromEntries(s.liens), titre = s.titre.join('\n');
  return `<div class="apercu"></div>
<form>
<label class="champ"><span>TITRE DU MORCEAU OU DU PROJET</span><textarea class="maj" name="titre" rows="2" maxlength="74" spellcheck="false">${e_(titre)}</textarea></label>
<p class="info gris" style="margin-top:8px">VA À LA LIGNE POUR COUPER UN TITRE LONG</p>
<div class="deux"><label class="champ"><span>TEXTE AVANT LES LIENS</span><input class="maj" name="texte" maxlength="60" value="${e_(s.texte || 'BIENTÔT DISPONIBLE')}"></label>
<label class="champ"><span>ANNÉE</span><input class="maj" name="annee" maxlength="12" inputmode="numeric" value="${e_(s.annee)}"></label></div>
<h3 class="titre3">CELLULE</h3>
<div class="atelier"><div class="labo"><div class="vue"></div><button type="button" class="ell" data-tirer>AU HASARD</button></div><div class="reglages">
<fieldset><legend>NOYAU</legend><div class="choix">${E.noyaux.map((n, i) => `<label><img src="/fichiers/mini/${n}_n.webp" alt="" loading="lazy"><input type="radio" name="c_n" value="${n}" aria-label="Noyau ${i + 1}"><span class="anneau"></span></label>`).join('')}</div></fieldset>
<fieldset><legend>ENVELOPPE</legend><div class="choix">${E.membranes.map((n, i) => `<label><img src="/fichiers/mini/${n}_m.webp" alt="" loading="lazy"><input type="radio" name="c_m" value="${n}" aria-label="Enveloppe ${i + 1}"><span class="anneau"></span></label>`).join('')}</div></fieldset>
<label class="glisse"><span>COULEUR DU NOYAU</span><input type="range" name="c_t" min="0" max="359" class="teintes"></label>
<label class="glisse"><span>ORIENTATION</span><input type="range" name="c_a" min="-180" max="180"></label>
<label class="glisse case"><input type="checkbox" name="c_r"><span>MIROIR</span></label>
<fieldset><legend>SURLIGNAGE DU TITRE</legend><div class="fluos">${Object.keys(NOMS).map((n) => `<label class="${n}"><input type="radio" name="c_f" value="${n}"><span>${NOMS[n]}</span></label>`).join('')}</div></fieldset>
</div></div><input type="hidden" name="bulle" value="${e_(s.bulle)}">
<h3 class="titre3">LIENS</h3>
<div class="coller"><textarea name="coller" aria-label="Coller tous les liens" placeholder="COLLE TOUS TES LIENS ICI&#10;ILS SE RANGENT TOUT SEULS"></textarea></div>
${E.plateformes.map((n) => `<label class="champ lien"><span>${n}</span><input name="${n}" type="url" autocapitalize="off" spellcheck="false" autocomplete="off" value="${e_(d[n] || '')}"></label>`).join('')}
<div class="actions"><button class="ell">${neuf ? 'CRÉER LA BULLE' : 'ENREGISTRER'}</button><span class="pour"></span></div>
</form>`;
}
function brancher(zone, cle, envoyer) {
  const f = $('form', zone), ap = $('.apercu', zone);
  const lire = () => ({ titre: f.titre.value.toLocaleUpperCase('fr').split('\n').map((x) => x.trim()).filter(Boolean), texte: f.texte.value.toLocaleUpperCase('fr'), annee: f.annee.value, bulle: f.elements.bulle.value, liens: Object.fromEntries(E.plateformes.map((n) => [n, f.elements[n].value.trim()])) });
  const F = f.elements;
  /* atelier : les réglages écrivent la cellule, le hasard remplit les réglages */
  const montrerCel = () => { const o = lireCel(F.bulle.value); F.c_n.value = o.n; F.c_m.value = o.m; F.c_t.value = o.t; F.c_a.value = o.a; F.c_r.checked = !!o.r; F.c_f.value = ton(F.bulle.value); };
  const ecrireCel = (nom) => { const o = lireCel(F.bulle.value); if (nom === 'c_f') o.f = F.c_f.value; else { o.n = F.c_n.value; o.m = F.c_m.value; o.t = +F.c_t.value; o.a = +F.c_a.value; o.r = F.c_r.checked ? 1 : 0; } F.bulle.value = codeCel(o); if (nom === 'c_n') F.c_f.value = ton(F.bulle.value); };
  const peindre = () => {
    const v = lire(), l = E.plateformes.filter((n) => v.liens[n]), b = v.bulle;
    const vue = $('.atelier .vue', f); if (vue.dataset.b !== v.bulle) { vue.dataset.b = v.bulle; vue.innerHTML = boule(v.bulle); }
    ap.innerHTML = `${boule(b)}<div class="dit ${ton(b)}"><p class="fluo${/[À-Ü]/.test(v.titre.join('')) ? ' acc' : ''}">${e_(v.titre.join(' ') || 'TITRE')}</p>${!l.length ? `<p class="sous">${e_(v.texte || 'BIENTÔT DISPONIBLE')}</p>` : `<ul>${l.map((n) => `<li>${n}</li>`).join('')}</ul>`}</div>`;
  };
  $('[data-tirer]', f).onclick = async () => { const r = await faire(() => appel('GET', 'cellule')); if (r) { F.bulle.value = r.bulle; montrerCel(); modifs.add(cle); peindre(); } };
  /* un lien collé n'importe où va sur sa plateforme */
  const ranger = (texte) => {
    const urls = texte.match(/https?:\/\/[^\s"'<>]+/g) || []; let ok = 0, non = 0;
    urls.forEach((u) => { let h = ''; try { h = new URL(u).hostname; } catch (_) { /* illisible */ } const p = PLACE.find(([, r]) => r.test(h)); if (p) { f.elements[p[0]].value = u.replace(/^http:/, 'https:'); ok++; } else non++; });
    if (urls.length) dire(ok ? `${ok} ${ok > 1 ? 'LIENS RANGÉS' : 'LIEN RANGÉ'}${non ? ` ET ${non} NON RECONNU${non > 1 ? 'S' : ''}` : ''}` : 'PLATEFORME NON RECONNUE', !ok);
    return ok;
  };
  f.addEventListener('paste', (e) => {
    const c = e.target, t = (e.clipboardData || { getData: () => '' }).getData('text');
    if (c.name !== 'coller' && !E.plateformes.includes(c.name)) return;
    if (ranger(t)) { e.preventDefault(); modifs.add(cle); peindre(); }
  });
  f.addEventListener('input', (e) => { if (e.target.name.startsWith('c_')) ecrireCel(e.target.name); if (e.target.name === 'coller') { if (ranger(e.target.value)) e.target.value = ''; } modifs.add(cle); peindre(); });
  f.addEventListener('submit', async (e) => { e.preventDefault(); await envoyer(lire()); });
  montrerCel(); peindre(); return f;
}

/* ---------- prochainement : la machine à bulles ---------- */
function prochainement() {
  const p = $('#p-prochainement');
  p.innerHTML = formulaire({ titre: [], annee: String(new Date().getFullYear()), texte: '', bulle: E.prochainement.bulle, liens: [] }, true) + `
<form class="attente"><h3 class="titre3">TEXTE DE LA BULLE COMING SOON</h3><label class="champ"><span>ELLE RESTE TOUJOURS SUR LA ROUE</span><input class="maj" name="attente" maxlength="60" value="${e_(E.prochainement.texte)}"></label><div class="actions"><button class="ell">ENREGISTRER</button></div></form>`;
  $('.apercu', p).insertAdjacentHTML('afterend', '<p class="info">COMPOSE UNE NOUVELLE BULLE<br>ELLE PASSE DEVANT SUR LA ROUE ET TU LA RETROUVES DANS SORTIES</p>');
  brancher(p, 'prochainement', async (v) => {
    const s = await faire(() => appel('POST', 'sorties', v), 'BULLE CRÉÉE\nTU PEUX LA MODIFIER ICI'); if (!s) return;
    modifs.delete('prochainement'); E = s; prochainement();
    const x = E.sorties.find((y) => y.id === s.creee); vider(); $$('#p-sorties details').forEach((d) => { d.open = false; }); $('#p-sorties').prepend(ficheSortie(x, true)); location.hash = 'sorties'; page(); scrollTo(0, 0);
  });
  $('.attente', p).onsubmit = async (e) => { e.preventDefault(); const s = await faire(() => appel('PUT', 'prochainement', { texte: e.target.attente.value }), 'ENREGISTRÉ EN LIGNE'); if (s) E = s; };
}

/* ---------- sorties : une fiche par bulle, chacune garde ses changements en cours ---------- */
const resume = (s) => `<span class="mini">${boule(s.bulle)}</span><span>${e_(s.titre.join(' '))}</span><span class="petit" aria-hidden="true">MODIFIER</span>`;
function ficheSortie(s, ouverte) {
  const d = document.createElement('details'), route = 'sorties/' + encodeURIComponent(s.id); d.open = !!ouverte;
  d.innerHTML = `<summary>${resume(s)}</summary>${formulaire(s)}`;
  brancher(d, s.id, async (v) => { const e = await faire(() => appel('PUT', route, v), 'ENREGISTRÉ EN LIGNE'); if (!e) return; E = e; modifs.delete(s.id); $('summary', d).innerHTML = resume(E.sorties.find((x) => x.id === s.id)); });
  $('.pour', d).innerHTML = '<button type="button" class="petit">SUPPRIMER CETTE BULLE</button>';
  deuxClics($('.pour button', d), async () => { const e = await faire(() => appel('DELETE', route), 'BULLE SUPPRIMÉE'); if (!e) return; E = e; modifs.delete(s.id); d.remove(); vider(); });
  return d;
}
function vider() { const p = $('#p-sorties'); $$('.rien', p).forEach((x) => x.remove()); if (!E.sorties.length && !$('details', p)) p.innerHTML = '<p class="sous rien">AUCUNE SORTIE<br>CRÉE UNE BULLE DANS COMING SOON</p>'; }
function sorties() { $('#p-sorties').replaceChildren(...E.sorties.map((s) => ficheSortie(s))); vider(); }

/* ---------- photos ---------- */
/* réduit la photo dans le navigateur : site léger, bonne orientation, et la position GPS du téléphone disparaît */
async function preparer(fichier) {
  let im; try { im = await createImageBitmap(fichier, { imageOrientation: 'from-image' }); } catch (_) { throw new Error('PHOTO ILLISIBLE\nESSAIE EN JPG OU PNG'); }
  const k = Math.min(1, 2400 / Math.max(im.width, im.height)), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k));
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, c.width, c.height); im.close();
  const vers = (t, q) => new Promise((ok) => c.toBlob(ok, t, q));
  let b = await vers('image/webp', .86); if (!b || b.type !== 'image/webp') b = await vers('image/jpeg', .87);
  return { b, w: c.width, h: c.height };
}
async function envoyerPhoto(place, fichier) { const { b, w, h } = await preparer(fichier); return appel('POST', `photo/${place}?w=${w}&h=${h}`, b, b.type); }

let occupe = false;
async function ajouter(fichiers) {
  const L = [...fichiers].filter((f) => f.type.startsWith('image/') || /\.hei[cf]$/i.test(f.name)); if (!L.length || occupe) return;
  occupe = true; let ok = 0, erreur = '';
  for (const [i, f] of L.entries()) {
    dire(`PHOTO ${i + 1} SUR ${L.length}`);
    try { E = await envoyerPhoto('galerie', f); ok++; galerie(); } catch (x) { erreur = x.message; if (!E) break; }
  }
  occupe = false;
  erreur ? dire(ok ? `${ok} EN LIGNE ${L.length - ok} REFUSÉE${L.length - ok > 1 ? 'S' : ''}` : erreur, true) : dire(ok > 1 ? `${ok} PHOTOS EN LIGNE` : 'PHOTO EN LIGNE');
}
const depot = $('#depot');
$('input', depot).onchange = (e) => { ajouter([...e.target.files]); e.target.value = ''; };
['dragenter', 'dragover'].forEach((n) => depot.addEventListener(n, (e) => { e.preventDefault(); depot.classList.add('dessus'); }));
['dragleave', 'drop'].forEach((n) => depot.addEventListener(n, (e) => { e.preventDefault(); depot.classList.remove('dessus'); }));
depot.addEventListener('drop', (e) => ajouter(e.dataTransfer.files));

async function ordonner(ids) { const s = await faire(() => appel('PUT', 'galerie/ordre', ids), 'ORDRE ENREGISTRÉ'); if (s) { E = s; galerie(); } return s; }
function galerie() {
  const G = E.galerie, g = $('#grille'), ids = G.map((x) => x.id), fl = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  g.innerHTML = G.map((x, i) => `<li data-p="${e_(x.id)}"><div class="vue" draggable="true"><img src="/photos/${e_(x.id)}" alt="Photo ${i + 1}" draggable="false" loading="lazy"><span class="cr">${e_(x.credit)}</span></div><div class="outils"><span class="num">${i + 1}</span><button class="fl" data-d="-1" aria-label="Avancer la photo ${i + 1}"${i ? '' : ' disabled'}>${fl('M15 5l-7 7 7 7')}</button><button class="fl" data-d="1" aria-label="Reculer la photo ${i + 1}"${i < G.length - 1 ? '' : ' disabled'}>${fl('M9 5l7 7-7 7')}</button><button class="petit" data-x aria-label="Supprimer la photo ${i + 1}">SUPPRIMER</button></div><label class="credit"><span>CRÉDIT</span><input class="maj" maxlength="80" placeholder="NOM DE LA PERSONNE" value="${e_(x.credit)}" aria-label="Crédit de la photo ${i + 1}"></label></li>`).join('') || '<li class="info" style="grid-column:1/-1">AUCUNE PHOTO<br>LA BULLE ZINE EST CACHÉE SUR LE SITE</li>';
  $$('[data-p]', g).forEach((li, i) => {
    $$('[data-d]', li).forEach((b) => { b.onclick = async () => { const n = [...ids], v = i + +b.dataset.d; [n[i], n[v]] = [n[v], n[i]]; if (await ordonner(n)) { const c = $$('[data-p]', g)[v], f = $(`[data-d="${b.dataset.d}"]:not(:disabled)`, c) || $('[data-d]:not(:disabled)', c); f && f.focus(); } }; });
    deuxClics($('[data-x]', li), async () => { const s = await faire(() => appel('DELETE', 'galerie/' + encodeURIComponent(li.dataset.p)), 'PHOTO SUPPRIMÉE'); if (s) { E = s; galerie(); } });
    const cr = $('.credit input', li);
    cr.oninput = () => { $('.cr', li).textContent = cr.value.toLocaleUpperCase('fr'); };
    cr.onkeydown = (e) => { if (e.key === 'Enter') cr.blur(); };
    cr.onchange = async () => { const s = await faire(() => appel('PUT', `galerie/${encodeURIComponent(li.dataset.p)}/credit`, { credit: cr.value }), 'CRÉDIT ENREGISTRÉ'); if (s) E = s; };
    li.ondragstart = (e) => { e.dataTransfer.setData('text/x-photo', li.dataset.p); e.dataTransfer.effectAllowed = 'move'; li.classList.add('tire'); };
    li.ondragend = () => $$('.tire,.cible', g).forEach((x) => x.classList.remove('tire', 'cible'));
    li.ondragover = (e) => { if ([...e.dataTransfer.types].includes('text/x-photo')) { e.preventDefault(); li.classList.add('cible'); } };
    li.ondragleave = () => li.classList.remove('cible');
    li.ondrop = (e) => { const a = e.dataTransfer.getData('text/x-photo'); if (!a) return; e.preventDefault(); if (a === li.dataset.p) return; const n = ids.filter((x) => x !== a); n.splice(i, 0, a); ordonner(n); };
  });
  const m = $('#moities');
  m.innerHTML = [['listen', 'LISTEN'], ['rejoindre', 'REJOINDRE']].map(([k, mot]) => { const p = E.photos[k]; return `<div><div class="vue">${p ? `<img src="/photos/${e_(p)}" alt="">` : ''}<span>${mot}</span></div><div class="outils"><label class="petit" style="margin:0">${p ? 'REMPLACER' : 'CHOISIR UNE PHOTO'}<input type="file" accept="image/*" data-m="${k}" aria-label="Photo ${mot}"></label>${p ? `<button class="petit" data-o="${k}" style="margin:0">ENLEVER</button>` : ''}</div></div>`; }).join('');
  $$('[data-m]', m).forEach((c) => { c.onchange = async () => { const f = c.files[0]; if (!f) return; dire('ENVOI EN COURS'); const s = await faire(() => envoyerPhoto(c.dataset.m, f), 'PHOTO EN LIGNE'); if (s) { E = s; galerie(); } }; });
  $$('[data-o]', m).forEach((b) => deuxClics(b, async () => { const s = await faire(() => appel('DELETE', 'photo/' + b.dataset.o), 'PHOTO ENLEVÉE'); if (s) { E = s; galerie(); } }));
}

appel('GET', 'etat').then(ouvrir, montrerPorte);
