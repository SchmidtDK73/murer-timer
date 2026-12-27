'use strict';
const NOEGLE = 'murertimer-v1', INDST = 'murertimer-indstillinger';
const TAET = 150;               // så mange meter må der være til et sted, appen kender
const GAMMEL = 5 * 60e3;        // en placering ældre end dette bruges ikke
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const tal = n => n.toLocaleString('da-DK', { maximumFractionDigits: 2 });
const timer = n => `${tal(n)} ${n === 1 ? 'time' : 'timer'}`;
const sum = a => Math.round(a.reduce((s, p) => s + p.timer, 0) * 100) / 100;
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const idag = () => iso(new Date());
const somDato = s => { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d); };
const gyldigDato = s => /^\d{4}-\d\d-\d\d$/.test(s) && iso(somDato(s)) === s;
const stort = s => s[0].toUpperCase() + s.slice(1);
const ens = s => s.trim().replace(/\s+/g, ' ').toLocaleLowerCase('da');
const nytId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

/* ---------- Lager ---------- */
let laesefejl = false;
function laes() {
  try {
    const raa = localStorage.getItem(NOEGLE);
    if (!raa) return [];
    const d = JSON.parse(raa);
    if (!Array.isArray(d)) throw 0;
    return d;
  } catch { laesefejl = true; return []; }
}
let poster = laes();
let indst = {};
try { indst = JSON.parse(localStorage.getItem(INDST)) || {}; } catch {}
function gemPoster(nye) {
  if (laesefejl) return false;   // overskriv aldrig noget, der ikke kunne læses
  try { localStorage.setItem(NOEGLE, JSON.stringify(nye)); poster = nye; return true; } catch { return false; }
}
function gemIndst() { try { localStorage.setItem(INDST, JSON.stringify(indst)); } catch {} }
const LAGERFEJL = 'Det kunne ikke gemmes på telefonen. Åbn appen igen, og prøv en gang til.';

/* ---------- GPS ---------- */
let pos = null, soeger = false, opslag = 0;
function afstand(a, b) {
  const r = Math.PI / 180, x = (b.lon - a.lon) * r * Math.cos((a.lat + b.lat) / 2 * r), y = (b.lat - a.lat) * r;
  return Math.hypot(x, y) * 6371000;
}
function frisk() { return pos && Date.now() - pos.tid < GAMMEL ? pos : null; }
// Kunder, senest brugte først, med afstanden til det nærmeste sted, de er set
function kunder() {
  const m = new Map(), p = frisk();
  for (const x of [...poster].sort((a, b) => b.dato.localeCompare(a.dato) || b.gemt - a.gemt)) {
    const n = ens(x.kunde);
    if (!m.has(n)) m.set(n, { navn: x.kunde, afst: Infinity, sted: false });
    if (x.lat != null) { const k = m.get(n); k.sted = true; if (p) k.afst = Math.min(k.afst, afstand(p, x)); }
  }
  return [...m.values()];
}
const taetNok = () => TAET + Math.min(pos?.usikker || 0, 150);
function kundeHer() {
  if (!frisk() || pos.usikker > 500) return null;
  const k = kunder().filter(k => k.afst <= taetNok()).sort((a, b) => a.afst - b.afst);
  return k[0] || null;
}
function findSted() {
  if (soeger) return;
  if (!navigator.geolocation) return visSted('Telefonen har ingen GPS.');
  soeger = true;
  if (!frisk()) pos = null;
  visSted();
  navigator.geolocation.getCurrentPosition(p => {
    soeger = false;
    const ny = { lat: p.coords.latitude, lon: p.coords.longitude, usikker: p.coords.accuracy, tid: Date.now(), adresse: '' };
    if (pos && pos.adresse && afstand(pos, ny) < 25) ny.adresse = pos.adresse;
    pos = ny;
    indst.gps = true; gemIndst();
    visSted(); foreslaa(); findAdresse(ny);
  }, f => {
    soeger = false; pos = null;
    if (f.code === 1) {
      indst.gps = false; gemIndst();
      visSted('Appen må ikke bruge GPS. Giv lov under Indstillinger, Placering, og prøv igen.');
    } else visSted('GPS fandt ikke stedet. Du kan godt skrive timer alligevel.');
    foreslaa();
  }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
}
async function findAdresse(p) {
  if (p.adresse) return;
  const nr = ++opslag;
  try {
    const u = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&accept-language=da&lat=${p.lat.toFixed(6)}&lon=${p.lon.toFixed(6)}`;
    const styr = new AbortController(), ur = setTimeout(() => styr.abort(), 10000);
    const r = await fetch(u, { signal: styr.signal }); clearTimeout(ur);
    if (!r.ok) return;
    const a = (await r.json()).address || {};
    const vej = [a.road || a.hamlet || a.isolated_dwelling, a.house_number].filter(Boolean).join(' ');
    const by = [a.postcode, a.village || a.town || a.city || a.suburb || a.municipality].filter(Boolean).join(' ');
    p.adresse = [vej, by].filter(Boolean).join(', ');
  } catch { return; }
  if (nr === opslag && pos === p) visSted();
}
function visSted(fejl) {
  const k = kundeHer(), p = frisk();
  $('gps').disabled = soeger;
  $('gps').textContent = indst.gps || p ? 'Find stedet igen' : 'Slå GPS til';
  if (p) {
    $('sted').textContent = k ? k.navn : (p.adresse.split(', ')[0] || 'Nyt sted');
    $('stedinfo').textContent = k ? ['Du er hos kunden', p.adresse].filter(Boolean).join(' · ')
      : `${p.adresse.split(', ')[1] ? p.adresse.split(', ')[1] + ' · ' : ''}Ingen kunde her endnu (GPS ± ${Math.round(p.usikker)} m)`;
  } else {
    $('sted').textContent = soeger ? 'Finder stedet …' : 'Hvor er du?';
    $('stedinfo').textContent = soeger ? 'Det tager et øjeblik.' : fejl || (indst.gps ? 'Tryk for at finde stedet igen.' : 'Slå GPS til, så finder appen kunden.');
  }
}

/* ---------- Formular ---------- */
let retter = null, kundeRoert = false, datoRoert = false, herRoert = false;
function foreslaa() {
  if (!retter && !kundeRoert) $('kunde').value = kundeHer()?.navn || '';
  visForslag(); visHer();
}
function visForslag() {
  const s = ens($('kunde').value), alle = kunder();
  const v = alle.filter(k => ens(k.navn) !== s && (!s || !kundeRoert || ens(k.navn).includes(s)))
    .sort((a, b) => (a.afst <= taetNok() ? a.afst : 1e9) - (b.afst <= taetNok() ? b.afst : 1e9)).slice(0, 5);
  $('forslag').innerHTML = v.map(k => `<button type="button" data-navn="${esc(k.navn)}">${esc(k.navn)}</button>`).join('');
}
// Stedet må kun knyttes til kunden, når han faktisk er der (ikke hjemme om aftenen)
function visHer() {
  const p = frisk();
  $('herlinje').hidden = !p || !!retter;
  if (herRoert) return;
  const n = ens($('kunde').value), k = kunder().find(k => ens(k.navn) === n), h = kundeHer();
  $('her').checked = !!p && p.usikker <= 500 && $('dato').value === idag() &&
    (k?.sted ? k.afst <= taetNok() : !h);
}
function laesTimer() {
  const s = $('timer').value.trim().replace(',', '.');
  return /^(\d+\.?\d*|\.\d+)$/.test(s) ? Math.round(+s * 100) / 100 : NaN;
}
// Hver time er en mursten, 8 i hvert skifte. Hvert andet skifte er forskudt som i en rigtig mur.
function visTimer() {
  const n = Math.min(24, laesTimer() || 0);
  let h = '';
  for (let r = 0; r < Math.max(1, Math.ceil(n / 8)); r++) {
    let fra = r * 8;
    h += '<div>' + (r % 2 ? [.5, 1, 1, 1, 1, 1, 1, 1, .5] : Array(8).fill(1)).map(b => {
      const fyld = Math.min(1, Math.max(0, (n - fra) / b)); fra += b;
      return `<i style="flex:${b} 1 0"><b style="width:${fyld * 100}%"></b></i>`;
    }).join('') + '</div>';
  }
  $('mur').innerHTML = h;
  for (const k of $('hurtig').children) k.setAttribute('aria-pressed', +k.dataset.timer === n);
}
const igaar = () => { const d = new Date(); d.setDate(d.getDate() - 1); return iso(d); };
function visDag() {
  $('idag').setAttribute('aria-pressed', $('dato').value === idag());
  $('igaar').setAttribute('aria-pressed', $('dato').value === igaar());
}
function vaelgDag(d) { $('dato').value = d; $('dato').onchange(); }
function skift(d) {
  const n = laesTimer() || 0;
  const ny = d > 0 ? Math.floor(n * 2 + 1) / 2 : Math.ceil(n * 2 - 1) / 2;
  $('timer').value = tal(Math.min(24, Math.max(0, ny)));
  $('fejl').hidden = true; visTimer();
}
function nulstil() {
  retter = null; kundeRoert = datoRoert = herRoert = false;
  $('timer').value = ''; $('dato').value = idag();
  $('formtitel').textContent = 'Skriv timer'; $('gem').textContent = 'Gem timer';
  $('retknapper').hidden = true; $('fejl').hidden = true;
  visTimer(); visDag(); foreslaa();
}
function fejl(t, felt) { $('fejl').textContent = t; $('fejl').hidden = false; if (felt) $(felt).focus(); }
$('form').onsubmit = e => {
  e.preventDefault();
  let kunde = $('kunde').value.trim().replace(/\s+/g, ' ');
  const t = laesTimer(), dato = $('dato').value;
  if (!kunde) return fejl('Skriv kundens navn.', 'kunde');
  if (!(t > 0 && t <= 24)) return fejl('Skriv et antal timer mellem 0 og 24, for eksempel 7,5.', 'timer');
  if (!gyldigDato(dato)) return fejl('Vælg en dag.', 'dato');
  if (dato > idag()) return fejl('Dagen er ikke kommet endnu.', 'dato');
  const gl = poster.find(p => p.id === retter);
  const kendt = poster.find(p => p.id !== retter && ens(p.kunde) === ens(kunde));
  if (kendt) kunde = kendt.kunde;
  const foer = poster;
  let nye;
  if (gl) nye = poster.map(p => p === gl ? { ...gl, kunde, timer: t, dato } : p);
  else {
    const ny = { id: nytId(), kunde, timer: t, dato, gemt: Date.now() }, s = frisk();
    if (s && $('her').checked) Object.assign(ny, { lat: +s.lat.toFixed(6), lon: +s.lon.toFixed(6), adresse: s.adresse });
    nye = [...poster, ny];
  }
  if (!gemPoster(nye)) return fejl(LAGERFEJL);
  document.activeElement?.blur();
  maaned = dato.slice(0, 7);
  besked(`${timer(t)} hos ${kunde} er ${gl ? 'rettet' : 'gemt'}`, foer);
  nulstil(); visAlt();
  navigator.storage?.persist?.().catch(() => {});
};
$('kunde').oninput = () => { kundeRoert = true; $('fejl').hidden = true; visForslag(); visHer(); };
$('forslag').onclick = e => {
  const n = e.target.dataset.navn; if (!n) return;
  $('kunde').value = n; kundeRoert = true; $('fejl').hidden = true; visForslag(); visHer();
};
$('dato').onchange = () => { datoRoert = true; $('fejl').hidden = true; visDag(); visHer(); };
$('idag').onclick = () => vaelgDag(idag());
$('igaar').onclick = () => vaelgDag(igaar());
$('her').onchange = () => { herRoert = true; };
$('timer').oninput = () => { $('fejl').hidden = true; visTimer(); };
$('hurtig').onclick = e => {
  const n = e.target.dataset.timer; if (!n) return;
  $('timer').value = tal(+n); $('fejl').hidden = true; visTimer();
};
$('minus').onclick = () => skift(-1);
$('plus').onclick = () => skift(1);
$('annuller').onclick = nulstil;
$('slet').onclick = () => {
  const p = poster.find(p => p.id === retter), foer = poster;
  if (!p) return nulstil();
  if (!gemPoster(poster.filter(x => x !== p))) return fejl(LAGERFEJL);
  besked(`${timer(p.timer)} hos ${p.kunde} er slettet`, foer);
  nulstil(); visAlt();
};
function ret(id) {
  const p = poster.find(p => p.id === id); if (!p) return;
  retter = id;
  $('kunde').value = p.kunde; $('timer').value = tal(p.timer); $('dato').value = p.dato;
  $('formtitel').textContent = 'Ret timer'; $('gem').textContent = 'Gem rettelsen';
  $('retknapper').hidden = false; $('fejl').hidden = true;
  visTimer(); visDag(); visForslag(); visHer();
  $('form').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
}

/* ---------- Liste ---------- */
let maaned = idag().slice(0, 7), fane = 'dage';
function visListe() {
  const d = somDato(maaned + '-01'), denne = poster.filter(p => p.dato.startsWith(maaned));
  $('maanedsnavn').textContent = stort(d.toLocaleDateString('da-DK', { month: 'long', year: 'numeric' }));
  $('sum').textContent = timer(sum(denne));
  $('naeste').disabled = maaned >= idag().slice(0, 7);
  $('forrige').disabled = !poster.some(p => p.dato.slice(0, 7) < maaned);
  $('fane-dage').setAttribute('aria-pressed', fane === 'dage');
  $('fane-kunder').setAttribute('aria-pressed', fane === 'kunder');
  const grupper = new Map();
  for (const p of [...denne].sort((a, b) => b.dato.localeCompare(a.dato) || b.gemt - a.gemt)) {
    const n = fane === 'dage' ? p.dato : ens(p.kunde);
    grupper.has(n) ? grupper.get(n).push(p) : grupper.set(n, [p]);
  }
  if (!denne.length) $('liste').innerHTML = '<p class="tom">Ingen timer i denne måned endnu.</p>';
  else if (fane === 'dage') $('liste').innerHTML = [...grupper].map(([dag, a]) =>
    `<h3><span>${stort(somDato(dag).toLocaleDateString('da-DK', { weekday: 'long', day: 'numeric', month: 'long' }))}</span>${a.length > 1 ? `<span>I alt ${tal(sum(a))}</span>` : ''}</h3>` +
    a.map(p => `<button type="button" class="linje" data-id="${esc(p.id)}"><span>${esc(p.kunde)}${p.adresse ? `<small>${esc(p.adresse)}</small>` : ''}</span><b>${tal(p.timer)} t</b></button>`).join('')).join('') +
    '<p class="tom">Tryk på en linje for at rette eller slette.</p>';
  else { const mest = Math.max(...[...grupper.values()].map(sum)); $('liste').innerHTML = [...grupper.values()].sort((a, b) => sum(b) - sum(a)).map(a => {
    const dage = new Set(a.map(p => p.dato)).size;
    return `<div class="linje"><span>${esc(a[0].kunde)}<small>${dage} ${dage === 1 ? 'dag' : 'dage'}</small></span><b>${tal(sum(a))} t</b><i class="andel" style="width:${sum(a) / mest * 100}%"></i></div>`;
  }).join(''); }
}
$('liste').onclick = e => { const l = e.target.closest('[data-id]'); if (l) ret(l.dataset.id); };
function bladr(n) { const d = somDato(maaned + '-01'); d.setMonth(d.getMonth() + n); maaned = iso(d).slice(0, 7); visListe(); }
$('forrige').onclick = () => bladr(-1);
$('naeste').onclick = () => bladr(1);
$('fane-dage').onclick = () => { fane = 'dage'; visListe(); };
$('fane-kunder').onclick = () => { fane = 'kunder'; visListe(); };

/* ---------- Besked med fortryd ---------- */
let beskedUr, tilbage = null;
function besked(t, foer) {
  $('beskedtekst').textContent = t; tilbage = foer || null;
  $('fortryd').hidden = !foer; $('besked').hidden = false;
  clearTimeout(beskedUr); beskedUr = setTimeout(() => { $('besked').hidden = true; }, 7000);
}
$('fortryd').onclick = () => {
  if (tilbage && gemPoster(tilbage)) { nulstil(); visAlt(); besked('Fortrudt'); }
  else besked(LAGERFEJL);
};

/* ---------- Sikkerhedskopi (CSV til Excel, kan hentes ind igen) ---------- */
const KOLONNER = ['Dato', 'Kunde', 'Timer', 'Adresse', 'Breddegrad', 'Længdegrad', 'Id'];
const komma = n => n == null ? '' : String(n).replace('.', ',');
function tilCsv() {
  const c = s => /[;"\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  return '\ufeff' + [KOLONNER, ...[...poster].sort((a, b) => a.dato.localeCompare(b.dato) || a.gemt - b.gemt)
    .map(p => [p.dato, p.kunde, komma(p.timer), p.adresse || '', komma(p.lat), komma(p.lon), p.id])]
    .map(r => r.map(c).join(';')).join('\r\n') + '\r\n';
}
function fraCsv(t) {
  t = t.replace(/^\ufeff/, '');
  const raekker = []; let r = [], f = '', i = 0, q = false;
  for (; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === ';') { r.push(f); f = ''; }
    else if (c === '\n') { r.push(f.replace(/\r$/, '')); raekker.push(r); r = []; f = ''; }
    else f += c;
  }
  if (f || r.length) { r.push(f.replace(/\r$/, '')); raekker.push(r); }
  const h = raekker.shift() || [], nr = n => h.indexOf(n);
  if (['Dato', 'Kunde', 'Timer', 'Id'].some(n => nr(n) < 0)) return null;
  const t2 = s => s ? Number(s.replace(',', '.')) : NaN;
  return raekker.flatMap((r, n) => {
    const v = k => (r[nr(k)] || '').trim();
    // Excel gemmer datoer som 26-12-2026
    const dato = v('Dato').replace(/^(\d\d)[-./](\d\d)[-./](\d{4})$/, '$3-$2-$1');
    const p = { id: v('Id') || nytId(), kunde: v('Kunde').slice(0, 80), timer: t2(v('Timer')), dato, gemt: Date.now() + n };
    if (!p.kunde || !gyldigDato(dato) || !(p.timer > 0 && p.timer <= 24)) return [];
    const lat = t2(v('Breddegrad')), lon = t2(v('Længdegrad'));
    if (Math.abs(lat) <= 90 && Math.abs(lon) <= 180) Object.assign(p, { lat, lon });
    if (v('Adresse')) p.adresse = v('Adresse');
    return [p];
  });
}
$('send').onclick = async () => {
  if (!poster.length) return besked('Der er ingen timer at sende endnu.');
  const navn = `murertimer-${idag()}.csv`, fil = new File([tilCsv()], navn, { type: 'text/csv' });
  try {
    if (navigator.canShare?.({ files: [fil] }) && matchMedia('(pointer:coarse)').matches) await navigator.share({ files: [fil] });
    else {
      const a = document.createElement('a'); a.href = URL.createObjectURL(fil); a.download = navn; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    }
    indst.kopi = Date.now(); gemIndst(); visKopi();
  } catch (e) { if (e.name !== 'AbortError') besked('Kopien kunne ikke sendes. Prøv igen.'); }
};
$('hent').onclick = () => $('fil').click();
$('fil').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  let ind = null; try { ind = fraCsv(await f.text()); } catch {}
  if (!ind) return besked('Filen er ikke en kopi fra denne app.');
  const har = new Set(poster.map(p => p.id)), nye = ind.filter(p => !har.has(p.id) && har.add(p.id)), foer = poster;
  if (!nye.length) return besked('Alt i kopien er her allerede.');
  if (!gemPoster([...poster, ...nye])) return besked(LAGERFEJL);
  besked(`${nye.length} ${nye.length === 1 ? 'linje' : 'linjer'} hentet ind`, foer); foreslaa(); visAlt();
};
function visKopi() {
  $('sidstekopi').textContent = indst.kopi ? `Sidste kopi: ${new Date(indst.kopi).toLocaleDateString('da-DK', { day: 'numeric', month: 'long', year: 'numeric' })}` : poster.length ? 'Du har ikke sendt en kopi endnu.' : '';
}

/* ---------- Start ---------- */
function visAlt() { visSted(); visListe(); visKopi(); }
nulstil(); visAlt();
if (laesefejl) fejl('De gemte timer kan ikke læses. Intet bliver overskrevet. Luk appen, og åbn den igen.');
if (indst.gps) findSted();
$('gps').onclick = findSted;
let sidstDag = idag();
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  if (sidstDag !== idag()) {
    if (maaned === sidstDag.slice(0, 7)) maaned = idag().slice(0, 7);
    sidstDag = idag();
    if (!retter && !datoRoert) $('dato').value = idag();
    visDag();
    visListe();
  }
  if (indst.gps && (!pos || Date.now() - pos.tid > 60e3)) { visSted(); findSted(); }
});
addEventListener('storage', e => { if (e.key === NOEGLE) { laesefejl = false; poster = laes(); visAlt(); foreslaa(); } });
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
