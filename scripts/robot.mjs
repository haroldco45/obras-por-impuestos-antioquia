// Robot de Obras por Impuestos Antioquia · Vibras Positivas HM
// Corre en GitHub Actions cada 30 minutos: trae noticias reales, sus fotos,
// fotos de Wikimedia Commons de los municipios y arma la imagen de vista previa (og.jpg).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const UA = 'Mozilla/5.0 (compatible; VibrasPositivasHM-Robot/1.0; +https://obras-por-impuestos-antioquia.netlify.app)';
const NEWS_FILE = path.join(ROOT, 'data/noticias.json');
const FOTOS_FILE = path.join(ROOT, 'data/fotos.json');
const IMG_N = path.join(ROOT, 'img/n');
const IMG_F = path.join(ROOT, 'img/f');
fs.mkdirSync(IMG_N, { recursive: true });
fs.mkdirSync(IMG_F, { recursive: true });

const QUERIES = [
  '"obras por impuestos" Antioquia',
  '"obras por impuestos" "Bajo Cauca"',
  '"obras por impuestos" Caucasia OR Nechí OR Urabá',
  '"obras por impuestos"',
  '"reconstrucción por impuestos" OR "OXI-R"',
  '"Agencia de Renovación del Territorio" "obras por impuestos"'
];
const RELEV = /obras? por impuestos|oxi\b|oxi-r|reconstrucci[oó]n por impuestos|renovaci[oó]n del territorio/i;
const NOT_CO = /per[uú]\b|peruan|lima\b|proinversi[oó]n|sunat|soles\b|S\/\s?\d|arequipa|apur[ií]mac|ayacucho|piura|cusco|sierra central|fen[oó]meno el ni[nñ]o|mef\b|gobierno regional|dict[aá]men|chile|ecuador|bolivia|paraguay/i;
const NOT_CO_SRC = /\.pe\b|per[uú]|perucheck|proactivo|rumbo minero|gesti[oó]n|el comercio per|canalb|serperuano|notiper|peru construye|plataforma del estado|stakeholders|am[eé]rica sistemas|notim[eé]rica|dem[oó]crata|diario ep|el peruano|andina/i;
const ANT = /antioquia|caucasia|nech[ií]|bajo cauca|urab[aá]|turbo|apartad[oó]|el bagre|zaragoza|segovia|remedios|anor[ií]|amalfi|ituango|hidroituango|taraz[aá]|c[aá]ceres|medell[ií]n|epm\b|argos|mineros|san rafael|san carlos|proantioquia|oriente antioque|dabeiba|carepa|chigorod[oó]|necocl[ií]|mutat[aá]/i;

// Fotos de Commons que usa la app (mismas búsquedas que index.html)
const PHOTO_Q = [
  'Caucasia Antioquia', 'Río Cauca Antioquia', 'Nechí Antioquia', 'Turbo Antioquia', 'Embalse de Guatapé',
  'Antioquia montañas carretera', 'Caucasia Antioquia río Cauca', 'Antioquia carretera rural montaña',
  'Medellín Antioquia panorama', 'Río Atrato', 'Río Magdalena Barrancabermeja', 'Río Nechí', 'El Bagre Antioquia',
  'Amalfi Antioquia', 'Anorí Antioquia', 'Chigorodó', 'Dabeiba Antioquia', 'San Rafael Antioquia',
  'Cuerpo de bomberos Colombia camión', 'Santo Domingo Antioquia', 'Medellín Antioquia', 'Carretera Colombia', 'San Carlos Antioquia', 'Apartadó Antioquia', 'Hospital Antioquia'
];

const sleep = ms => new Promise(r => setTimeout(r, ms));
async function get(url, opt = {}, ms = 15000) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    return await fetch(url, { ...opt, signal: ctl.signal, headers: { 'User-Agent': UA, 'Accept-Language': 'es-CO,es;q=0.9', ...(opt.headers || {}) }, redirect: 'follow' });
  } finally { clearTimeout(t); }
}
const dec = s => (s || '').replace(/<!\[CDATA\[|\]\]>/g, '').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16))).replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/<[^>]+>/g, '').trim();
const tag = (x, t) => { const m = x.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`, 'i')); return m ? dec(m[1]) : ''; };
const norm = s => (s || '').toLowerCase().normalize('NFD').replace(/[^\w ]/g, '').replace(/\s+/g, ' ').trim().slice(0, 70);
const hash = s => crypto.createHash('sha1').update(s).digest('hex').slice(0, 14);

async function bing(q) {
  const r = await get(`https://www.bing.com/news/search?q=${encodeURIComponent(q)}&format=rss&setlang=es&cc=CO`);
  if (!r.ok) return [];
  const x = await r.text();
  return [...x.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(m => {
    const it = m[1];
    let link = tag(it, 'link');
    const u = link.match(/[?&]url=([^&]+)/); if (u) link = decodeURIComponent(u[1]);
    const img = (it.match(/<News:Image>([\s\S]*?)<\/News:Image>/i) || [])[1];
    return { t: tag(it, 'title'), u: link, s: tag(it, 'News:Source'), d: new Date(tag(it, 'pubDate') || Date.now()).toISOString(), desc: tag(it, 'description'), bimg: img ? dec(img) : '' };
  });
}
async function gnews(q) {
  const r = await get(`https://news.google.com/rss/search?q=${encodeURIComponent(q + ' when:60d')}&hl=es-419&gl=CO&ceid=CO:es-419`);
  if (!r.ok) return [];
  const x = await r.text();
  return [...x.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(m => {
    const it = m[1];
    let t = tag(it, 'title'); const s = tag(it, 'source');
    if (s && t.endsWith(' - ' + s)) t = t.slice(0, -(s.length + 3));
    return { t, u: tag(it, 'link'), s, d: new Date(tag(it, 'pubDate') || Date.now()).toISOString(), desc: '', gn: 1 };
  });
}
async function ogImage(url) {
  try {
    const r = await get(url, {}, 12000);
    if (!r.ok) return '';
    const h = (await r.text()).slice(0, 300000);
    const m = h.match(/<meta[^>]+(?:property|name)=["'](?:og:image|twitter:image)(?::src)?["'][^>]+content=["']([^"']+)["']/i)
      || h.match(/<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["'](?:og:image|twitter:image)["']/i);
    return m ? new URL(dec(m[1]), r.url).href : '';
  } catch { return ''; }
}
async function download(url, dir, name) {
  try {
    const out = path.join(dir, name + '.jpg');
    if (fs.existsSync(out)) return path.relative(ROOT, out);
    const r = await get(url, {}, 20000);
    if (!r.ok) return '';
    const ct = r.headers.get('content-type') || '';
    if (!/image\//.test(ct)) return '';
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length < 8000 || buf.length > 4_000_000) return '';
    let data = buf;
    try {
      const sharp = (await import('sharp')).default;
      data = await sharp(buf).rotate().resize({ width: 1200, withoutEnlargement: true }).jpeg({ quality: 78, mozjpeg: true }).toBuffer();
    } catch {}
    fs.writeFileSync(out, data);
    return path.relative(ROOT, out);
  } catch { return ''; }
}

async function commons(q) {
  const url = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=10&gsrsearch=' +
    encodeURIComponent(q + ' filetype:bitmap') + '&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=1280';
  try {
    const r = await get(url); const j = await r.json();
    const ps = Object.values((j.query || {}).pages || {}).sort((a, b) => a.index - b.index);
    return ps.map(p => {
      const ii = (p.imageinfo || [])[0] || {}; const m = ii.extmetadata || {};
      return { src: ii.thumburl || ii.url, page: ii.descriptionurl, a: dec((m.Artist || {}).value || '').slice(0, 60), lic: (m.LicenseShortName || {}).value || '' };
    }).filter(x => x.src && /\.jpe?g/i.test(x.src)).slice(0, 4);
  } catch { return []; }
}

async function main() {
  // ---------- NOTICIAS ----------
  const prev = fs.existsSync(NEWS_FILE) ? JSON.parse(fs.readFileSync(NEWS_FILE, 'utf8')) : { items: [] };
  const found = [];
  for (const q of QUERIES) {
    for (const fn of [bing, gnews]) {
      try { found.push(...await fn(q)); } catch (e) { console.log('fuente falló', q, e.message); }
      await sleep(600);
    }
  }
  const byKey = new Map();
  for (const it of [...prev.items, ...found]) {
    if (!it.t || !it.u) continue;
    it.t = dec(it.t); it.s = dec(it.s);
    const text = it.t + ' ' + (it.desc || '');
    if (!RELEV.test(text)) continue;
    if ((NOT_CO.test(text) || NOT_CO_SRC.test((it.s || '') + ' ' + (it.gn ? '' : it.u))) && !/colombia|colombian|antioquia|bogot[aá]/i.test(text)) continue;
    const k = norm(it.t);
    const old = byKey.get(k);
    // preferir enlace directo (Bing / semilla) sobre Google News
    if (!old || (old.gn && !it.gn)) byKey.set(k, { ...old, ...it, img: it.img || (old && old.img) || '' });
  }
  let items = [...byKey.values()]
    .map(it => ({ ...it, r: ANT.test(it.t + ' ' + (it.desc || '')) ? 'antioquia' : 'nacional' }))
    .sort((a, b) => new Date(b.d) - new Date(a.d))
    .slice(0, 45);

  // fotos reales de cada noticia (og:image del medio)
  let n = 0;
  for (const it of items) {
    if (it.img || n >= 20) continue;
    let src = it.bimg ? it.bimg.replace(/&amp;/g, '&') + (it.bimg.includes('?') ? '&' : '?') + 'w=1000&h=560&c=7' : '';
    if (!src && it.gn) continue;
    n++;
    if (!it.gn) src = (await ogImage(it.u)) || src;
    if (src) {
      const local = await download(src, IMG_N, hash(it.u));
      if (local) it.img = local;
    }
  }
  items = items.map(({ desc, bimg, ...rest }) => rest);
  // limpiar fotos de noticias que ya no se usan
  const used = new Set(items.map(i => i.img).filter(Boolean).map(p => path.basename(p)));
  for (const f of fs.readdirSync(IMG_N)) if (!used.has(f)) fs.unlinkSync(path.join(IMG_N, f));

  const now = new Date().toISOString();
  const changed = JSON.stringify(items) !== JSON.stringify(prev.items);
  fs.writeFileSync(NEWS_FILE, JSON.stringify({ updated: changed ? now : (prev.updated || now), checked: now, items }, null, 1));
  console.log(`noticias: ${items.length} (${changed ? 'con cambios' : 'sin cambios'})`);

  // ---------- FOTOS DE COMMONS (una vez al día basta) ----------
  const fotos = fs.existsSync(FOTOS_FILE) ? JSON.parse(fs.readFileSync(FOTOS_FILE, 'utf8')) : { q: {} };
  const stale = !fotos.updated || (Date.now() - new Date(fotos.updated)) > 24 * 3600e3;
  if (stale || PHOTO_Q.some(q => !(fotos.q[q] || []).length)) {
    for (const q of PHOTO_Q) {
      if (!stale && (fotos.q[q] || []).length) continue;
      const list = await commons(q);
      const out = [];
      for (const p of list.slice(0, 3)) {
        const local = await download(p.src, IMG_F, hash(p.src));
        out.push({ ...p, src: local || p.src });
      }
      if (out.length) fotos.q[q] = out;
      await sleep(400);
    }
    fotos.updated = now;
    fs.writeFileSync(FOTOS_FILE, JSON.stringify(fotos, null, 1));
    console.log('fotos de Commons actualizadas');
  }

  // ---------- IMAGEN DE VISTA PREVIA (og.jpg) ----------
  const og = path.join(ROOT, 'og.jpg');
  if (!fs.existsSync(og)) {
    try {
      const sharp = (await import('sharp')).default;
      const cand = [...(fotos.q['Caucasia Antioquia'] || []), ...(fotos.q['Río Cauca Antioquia'] || []), ...(fotos.q['Nechí Antioquia'] || [])]
        .map(p => p.src).filter(s => s && !/^https?:/.test(s));
      if (cand.length) {
        const base = await sharp(path.join(ROOT, cand[0])).resize(1200, 630, { fit: 'cover' }).toBuffer();
        const svg = `<svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">
          <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b2545" stop-opacity=".15"/><stop offset=".55" stop-color="#0b2545" stop-opacity=".6"/><stop offset="1" stop-color="#0b2545" stop-opacity=".97"/></linearGradient></defs>
          <rect width="1200" height="630" fill="url(#g)"/>
          <rect x="60" y="300" width="330" height="44" rx="8" fill="#f39200"/>
          <text x="78" y="330" font-family="DejaVu Sans, Arial" font-weight="700" font-size="22" fill="#fff">GUÍA CIUDADANA · 2026</text>
          <text x="60" y="420" font-family="DejaVu Sans, Arial" font-weight="900" font-size="74" fill="#fff">Obras por Impuestos</text>
          <text x="60" y="500" font-family="DejaVu Sans, Arial" font-weight="900" font-size="74" fill="#f39200">Antioquia</text>
          <text x="60" y="570" font-family="DejaVu Sans, Arial" font-size="28" fill="#e6edf7">Cómo funciona · Obras en el Bajo Cauca · OXI-R · Noticias al día</text>
          <text x="1140" y="610" text-anchor="end" font-family="DejaVu Sans, Arial" font-size="18" fill="#cfd9e8">Vibras Positivas HM</text>
        </svg>`;
        await sharp(base).composite([{ input: Buffer.from(svg) }]).jpeg({ quality: 84 }).toFile(og);
        console.log('og.jpg creada');
      }
    } catch (e) { console.log('og.jpg no se pudo crear', e.message); }
  }
}
main().catch(e => { console.error(e); process.exit(0); });
