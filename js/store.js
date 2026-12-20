/* Spring App Store - shared UI logic */
const ROOT = window.SPRING_ROOT || '';
const LANGENT = LANGS.find(l => l[0] === window.SPRING_LANG) || LANGS[0];
const LANG = LANGENT[0];
const DICT = I18N[LANGENT[4] || LANG] || {};
const PAGE = window.SPRING_PAGE || 'index';
const t = (k, v) => { const s = DICT[k] ?? I18N.us[k] ?? k; return v ? s.replace(/\{(\w+)\}/g, (m, n) => v[n] ?? m) : s; };
const LOCALE = LANGENT[3];
const catName = n => t('cat.' + n) === 'cat.' + n ? n : t('cat.' + n);

const CARDS = [['Apps by Spring','assets/orig/cat-spring.png'],['Business','assets/orig/cat-business.png'],['Travel','assets/orig/cat-travel.png'],['Sports & Fitness','assets/orig/cat-sports.png'],
  ['Social Networking','assets/orig/cat-social.png'],['News','assets/orig/cat-news.png'],['Lifestyle','assets/orig/cat-lifestyle.png'],['Games','assets/orig/cat-games.png'],
  ['Entertainment','assets/orig/cat-entertainment.png'],['Education','assets/orig/cat-education.png'],['Family & Kids','assets/orig/cat-family.png'],['Music','assets/orig/cat-music.png']];
/* categories a developer can pick */
const CATEGORIES = ['Business','Travel','Sports & Fitness','Social Networking','News','Lifestyle','Games','Entertainment','Education','Family & Kids','Music','Productivity','Utilities'].map(n => [n]);
const PAGES = { index: 'index.html', app: 'app.html', search: 'search.html', signin: 'signin.html', developers: 'developers.html', admin: 'admin.html' };

const $ = (s, r=document) => r.querySelector(s);
const $$ = (s, r=document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const QS = () => new URLSearchParams(window.__QS !== undefined ? window.__QS : location.search);
function go(url){ const m = url.match(/^([a-z]+)\.html(.*)$/); if (window.__go && m) window.__go(m[1], m[2]); else location.href = url; }
function applyI18n(root=document){
  $$('[data-i18n]', root).forEach(e => e.textContent = t(e.dataset.i18n));
  $$('[data-i18n-html]', root).forEach(e => e.innerHTML = t(e.dataset.i18nHtml));
  $$('[data-i18n-ph]', root).forEach(e => e.placeholder = t(e.dataset.i18nPh));
  $$('[data-i18n-aria]', root).forEach(e => e.setAttribute('aria-label', t(e.dataset.i18nAria)));
  document.documentElement.lang = LOCALE;
  document.documentElement.dir = RTL_LANGS.includes(LANG) ? 'rtl' : 'ltr';
}

function fmtSize(b){ if(!b && b!==0) return '—'; const u=['bytes','KB','MB','GB']; let i=0; while(b>=1024&&i<3){b/=1024;i++} return (i?b.toFixed(1):b)+' '+u[i]; }
function fmtDate(iso){ try{ return new Date(iso).toLocaleDateString(LOCALE,{month:'short',day:'2-digit',year:'numeric'}); }catch(e){ return '—'; } }
function slugify(s){ return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,48) || 'app'; }
function siteBase(){ return window.__BASE || new URL(ROOT, document.baseURI).href; }
function absUrl(p){ return /^(https?:|data:|blob:)/i.test(p) ? p : new URL(p, siteBase()).href; }
function downloadUrl(a){ return a.file ? absUrl(a.file) : '#'; }
function directLink(a){ if (!a.file) return ''; return a.file.startsWith('data:') ? new URL('apps/'+a.id+'/'+(a.fileName||'app.sapp'), siteBase()).href : absUrl(a.file); }
function iconHtml(a, size){
  const st = size ? `style="width:${size}px;height:${size}px;--s:${size}px"` : '';
  const src = a.icon || a.iconPath;
  if (src) return `<span class="appicon" ${st}><img src="${esc(absUrl(src))}" alt="" loading="lazy"></span>`;
  return `<span class="appicon gen" ${st}><span style="position:absolute;inset:0;background:linear-gradient(135deg,#6c7a89,#222 160%)"></span><span style="position:relative;z-index:1">${esc((a.name||'?')[0].toUpperCase())}</span></span>`;
}
async function loadApps(){
  let apps = [];
  try {
    if (window.__APPS) apps = window.__APPS.apps || [];
    else { const r = await fetch(ROOT + 'apps.json?_=' + Date.now(), {cache:'no-store'}); if (r.ok) apps = (await r.json()).apps || []; }
  } catch(e){}
  await SP.ready;
  apps = SP.mergeDemoPublished(apps);
  return apps.slice().sort((a,b) => (b.updated||'').localeCompare(a.updated||''));
}
function matchApps(apps, q){
  q = (q||'').trim().toLowerCase(); if (!q) return [];
  const words = q.split(/\s+/);
  return apps.filter(a => { const hay = [a.name, a.tagline, a.description, a.developer, a.category, catName(a.category||'')].join(' ').toLowerCase(); return words.every(w => hay.includes(w)); });
}

function renderChrome(active, opts={}){
  const nav = [['index.html','nav.store','store'],['index.html#categories','nav.categories','cat'],['index.html#all','nav.apps','apps'],['developers.html','nav.developers','dev'],['developers.html#guide','nav.support','sup']];
  $('#gnav').innerHTML = `<ul>
    <li class="logo"><a href="index.html" aria-label="Spring App Store"><img src="${ROOT}assets/logo.png" alt="Spring"></a></li>
    ${nav.map(n=>`<li class="${n[2]===active?'on keep':''}"><a href="${n[0]}">${t(n[1])}</a></li>`).join('')}
  </ul><form class="gsearch" role="search" id="gsearch" action="search.html"><input type="search" name="q" placeholder="${esc(t('search.ph'))}" aria-label="${esc(t('search.aria'))}" value="${esc(opts.q||'')}"></form>`;
  $('#gnav').className = 'gnav';
  $('#gsearch').addEventListener('submit', e => { e.preventDefault(); const q = e.target.q.value.trim();
    if (typeof window.onSearch === 'function') window.onSearch(q, true); else go('search.html' + (q ? '?q=' + encodeURIComponent(q) : '')); });
  $('#gsearch input').addEventListener('input', e => { if (typeof window.onSearch === 'function') window.onSearch(e.target.value.trim()); });

  const sub = $('#pnav'); if (sub) {
    sub.innerHTML = `<a class="brand" href="index.html"><img src="${ROOT}assets/logo.png" alt="">Spring App Store</a>
    <ul><li><a href="index.html#categories">${t('pn.features')}</a></li><li><a href="index.html?cat=${encodeURIComponent('Apps by Spring')}#all">${t('pn.builtin')}</a></li>
    <li><a href="index.html" class="${active==='store'?'on':''}">${t('pn.store')}</a></li><li><a href="developers.html" class="${active==='dev'?'on':''}">${t('pn.dev')}</a></li>
    <li><a href="signin.html">${t('pn.id')}</a></li><li id="acct"><a class="pill" href="signin.html">${t('pn.signin')}</a></li></ul>`;
    const paint = u => { const el = $('#acct'); if (!el) return; el.innerHTML = u
      ? `<span class="who2">${esc(u.name)}</span> <a href="developers.html" class="pill">${t('pn.dash')}</a>${u.isAdmin?` <a href="admin.html" class="pill gray">${t('pn.review')}</a>`:''} <a href="#" id="so" class="sm">${t('pn.signout')}</a>`
      : `<a class="pill" href="signin.html">${t('pn.signin')}</a>`;
      const so = $('#so'); if (so) so.onclick = async e => { e.preventDefault(); await SP.signOut(); go('index.html'); }; };
    paint(SP.user); SP.onChange(paint); SP.ready.then(() => paint(SP.user));
  }
  const f = $('#footer'); if (f) {
    const qs = QS().toString(), page = PAGES[PAGE] || 'index.html';
    const langs = `<select id="langSel" aria-label="${esc(t('ft.region'))}">${LANGS.map(l => `<option value="${l[0]}" ${l[0]===LANG?'selected':''}>${esc(l[1])} — ${esc(l[2])}</option>`).join('')}</select>`;
    f.innerHTML = `
    <p class="disc">${t('ft.disc')}</p>
    <div class="crumb"><span class="cl"><img src="${ROOT}assets/logo.png" alt=""></span><a href="index.html" class="c1">${t('ft.c1')}</a><span class="c2">${t('ft.c2')}</span></div>
    <div class="sitemap">
      <div><h4>${t('ft.h1')}</h4><a href="index.html#categories">${t('ft.features')}</a><a href="index.html?cat=${encodeURIComponent('Apps by Spring')}#all">${t('ft.builtin')}</a><a href="index.html">${t('ft.store')}</a>${SP.cfg.launcherUrl?`<a href="${esc(SP.cfg.launcherUrl)}">${t('ft.get')}</a>`:''}</div>
      <div><h4>${t('ft.h2')}</h4><a href="index.html?cat=Games#all">${t('ft.games')}</a><a href="index.html?cat=Productivity#all">${t('ft.prod')}</a><a href="index.html?cat=Utilities#all">${t('ft.util')}</a><a href="index.html?cat=Music#all">${t('ft.music')}</a><a href="index.html?cat=Education#all">${t('ft.edu')}</a></div>
      <div><h4>${t('ft.h3')}</h4><a href="developers.html">${t('ft.devdash')}</a><a href="developers.html#guide">${t('ft.guide')}</a><a href="signin.html">${t('ft.id')}</a></div>
      <div><h4>${t('ft.h4')}</h4><a href="developers.html#guide">${t('ft.open')}</a><a href="developers.html#guide">${t('ft.direct')}</a><a href="signin.html">${t('ft.manage')}</a></div>
    </div>
    <div class="fbar"><span>${t('ft.bar',{store:`<a href="index.html">${t('ft.barStore')}</a>`,id:`<a href="signin.html">${t('ft.id')}</a>`,guide:`<a href="developers.html#guide">${t('ft.barGuide')}</a>`})}</span>
      <span class="fl"><a href="index.html">${t('nav.store')}</a><a href="developers.html">${t('nav.developers')}</a><a href="signin.html">${t('ft.id')}</a><a href="developers.html#guide">${t('nav.support')}</a></span></div>
    <div class="fbar langs"><span>${t('ft.region')}</span><span class="fl">${langs}</span></div>
    <div class="copy">${t('ft.copy',{y:new Date().getFullYear()})}</div>`;
    $('#langSel', f).onchange = e => { const c = e.target.value; try { localStorage.setItem('spring.lang', c); } catch (err) {}
      const q = QS().toString(), h = window.__HASH || '';
      if (window.__go) window.__go(PAGE, q ? '?' + q : '', c); else location.href = ROOT + c + '/' + page + (q ? '?' + q : ''); };
  }
  applyI18n();
}
function appRow(a){
  return `<div class="item">
    <a href="app.html?id=${encodeURIComponent(a.id)}" aria-label="${esc(a.name)}">${iconHtml(a,64)}</a>
    <div class="t"><a class="n" href="app.html?id=${encodeURIComponent(a.id)}">${esc(a.name)}</a>
      <div class="c">${esc(catName(a.category||'Other'))} · v${esc(a.version||'1.0')} · ${fmtSize(a.size)}</div>
      <div class="d">${esc(a.tagline || a.description || '')}</div></div>
    <a class="pill" href="${esc(downloadUrl(a))}" download>${t('dl')}</a></div>`;
}

/* icons inside dashboards: private files need signed URLs in Supabase mode */
function dashIcon(a, size){ return `<span class="ic" data-icon="${esc(a.id)}" style="display:contents">${iconHtml({name:a.name,category:a.category,icon:SP.mode==='demo'?a.iconPath:null},size)}</span>`; }
async function hydrateIcons(root, apps, size){
  if (SP.mode === 'demo') return;
  for (const a of apps) { if (!a.iconPath) continue;
    try { const u = await SP.signedAsset(a.iconPath); const el = root.querySelector(`[data-icon="${a.id}"]`); if (el) el.innerHTML = iconHtml({icon:u}, size); } catch(e){} }
}
function liveLink(a){ const p = a.published; if (!p) return ''; return p.externalUrl || new URL('apps/'+a.id+'/'+(p.fileName||'app.sapp'), siteBase()).href; }
function statusBadge(a){ return `<span class="st ${a.status}">${t('st.' + a.status)}</span>`; }

/* Images: no right-click menu, no dragging, no long-press "save image" (apps' .sapp download links are not affected). */
document.addEventListener('contextmenu', e => { if (e.target.closest && e.target.closest('img, picture, .pimg, .appicon, .cardx, .bnr, .dlbtn, .shots, .brand, .logo, .idmark, .promo')) e.preventDefault(); });
document.addEventListener('dragstart', e => { if (e.target && (e.target.tagName === 'IMG' || (e.target.closest && e.target.closest('img')))) e.preventDefault(); });

/* protectImages: every <img> is swapped for a background-image <span>, so there is no image element to save, drag or long-press. */
(function () {
  const seen = new WeakSet();
  function conv(img) {
    if (seen.has(img) || !img.isConnected) return; seen.add(img);
    const go = () => {
      if (!img.isConnected) return;
      const s = document.createElement('span');
      s.className = (img.className ? img.className + ' ' : '') + 'pimg';
      let st = img.getAttribute('style') || '';
      const w = img.getAttribute('width'), h = img.getAttribute('height');
      if (w) st += ';width:' + w + 'px'; if (h) st += ';height:' + h + 'px';
      s.setAttribute('style', st + ';background-image:url("' + (img.currentSrc || img.src).replace(/"/g, '%22') + '");aspect-ratio:' + (img.naturalWidth || 1) + '/' + (img.naturalHeight || 1));
      const alt = img.getAttribute('alt');
      if (alt) { s.setAttribute('role', 'img'); s.setAttribute('aria-label', alt); } else s.setAttribute('aria-hidden', 'true');
      img.replaceWith(s);
    };
    if (img.complete && img.naturalWidth) go(); else { img.addEventListener('load', go, { once: true }); img.addEventListener('error', () => img.remove(), { once: true }); }
  }
  const scan = r => { if (r.nodeType !== 1) return; if (r.tagName === 'IMG') conv(r); r.querySelectorAll && r.querySelectorAll('img').forEach(conv); };
  const start = () => { scan(document.body); new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(scan))).observe(document.body, { childList: true, subtree: true }); };
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
