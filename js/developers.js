renderChrome('dev'); document.title = t('dv.title');
let MINE = [], editing = null, mode = 'upload', sappFile = null;
$('#category').innerHTML = CATEGORIES.map(c => `<option value="${esc(c[0])}">${esc(catName(c[0]))}</option>`).join('');
$('#steps').innerHTML = [1, 2, 3, 4, 5, 6].map(i => `<li>${t('gd.' + i, { st: `<span class="st pending">${t('st.pending')}</span>` })}</li>`).join('');
const msg = (ty, h) => $('#appMsg').innerHTML = h ? `<div class="msg ${ty}">${h}</div>` : '';
const resetDrop = () => { $('#dropT').textContent = t('dv.drop'); $('#dropS').textContent = t('dv.dropS'); };

SP.ready.then(async () => {
  if (!SP.user) { $('#gate').hidden = false; $('#dash').hidden = true; return; }
  $('#gate').hidden = true; $('#dash').hidden = false;
  $('#hello').innerHTML = t('dv.signedAs', { n: `<b>${esc(SP.user.name)}</b>`, e: esc(SP.user.email) });
  await refresh();
});
async function refresh() { try { MINE = await SP.listMine(); } catch (e) { msg('err', esc(e.message)); } renderMine(); }

function linkCell(a) {
  const live = liveLink(a);
  if (a.status === 'rejected') return `<span class="note">${t('dv.rejected')}${a.rejectReason ? ': ' + esc(a.rejectReason) : ''}</span>` + (live ? `<br><span class="linkcell">${esc(live)}</span>` : '');
  if (live) return `<span class="linkcell">${esc(live)}</span>${a.status === 'pending' ? `<br><span class="note">${t('dv.liveUpd', { v: esc(a.published.version) })}</span>` : ''}`;
  return `<span class="note">${t('dv.avail')}</span>`;
}
function renderMine() {
  $('#count').textContent = MINE.length ? `(${MINE.length})` : '';
  $('#mine').innerHTML = MINE.length ? `<table class="apps"><thead><tr><th>${t('dv.thApp')}</th><th>${t('dv.thStatus')}</th><th>${t('dv.thLink')}</th><th></th></tr></thead><tbody>` +
    MINE.map(a => `<tr data-id="${esc(a.id)}"><td class="nm">${dashIcon(a, 40)}<span><b>${esc(a.name)}</b><br><span class="note">v${esc(a.version)} · ${esc(catName(a.category || ''))}</span></span></td>
      <td>${statusBadge(a)}</td><td>${linkCell(a)}</td>
      <td class="acts">${liveLink(a) ? `<button class="pill gray" data-act="copy">${t('dv.copyLink')}</button> ` : ''}<button class="pill gray" data-act="edit">${t('dv.edit')}</button> <button class="pill red" data-act="del">${t('dv.del')}</button></td></tr>`).join('') + '</tbody></table>'
    : `<div class="empty" style="border:0;box-shadow:none">${t('dv.none')}</div>`;
  hydrateIcons($('#mine'), MINE, 40);
  $$('#mine button').forEach(b => b.onclick = async () => {
    const a = MINE.find(x => x.id === b.closest('tr').dataset.id);
    if (b.dataset.act === 'copy') { try { await navigator.clipboard.writeText(liveLink(a)); b.textContent = t('ap.copied'); setTimeout(() => b.textContent = t('dv.copyLink'), 1500); } catch (e) { b.textContent = '…'; } }
    if (b.dataset.act === 'edit') startEdit(a);
    if (b.dataset.act === 'del') {
      if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = t('dv.confirmDel'); setTimeout(() => { b.dataset.sure = ''; b.textContent = t('dv.del'); }, 3500); return; }
      try { await SP.remove(a.id); if (editing && editing.id === a.id) resetForm(); msg('ok', t('dv.deleted', { n: esc(a.name) }) + (a.published ? t('dv.deletedLive') : '')); await refresh(); } catch (e) { msg('err', esc(e.message)); }
    }
  });
}

$$('.tabs button').forEach(b => b.onclick = () => { mode = b.dataset.m; $$('.tabs button').forEach(x => x.classList.toggle('on', x === b)); $('#mUpload').hidden = mode !== 'upload'; $('#mLink').hidden = mode !== 'link'; });
const drop = $('#drop'), fin = $('#sapp');
drop.onclick = () => fin.click();
drop.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fin.click(); } };
['dragover', 'dragenter'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); }));
['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('over'); }));
drop.addEventListener('drop', e => pick(e.dataTransfer.files[0]));
fin.onchange = () => pick(fin.files[0]);
function pick(f) {
  if (!f) return;
  if (!/\.sapp$/i.test(f.name)) { msg('err', t('dv.errExt')); return; }
  sappFile = f; msg('', ''); $('#dropT').textContent = f.name; $('#dropS').textContent = t('dv.dropChange', { s: fmtSize(f.size) });
}
function resetForm() {
  editing = null; sappFile = null; $('#appForm').reset(); $('#version').value = '1.0'; resetDrop();
  $('#formTitle').textContent = t('dv.formNew'); $('#submitBtn').textContent = t('dv.submit'); $('#cancelEdit').hidden = true;
}
function startEdit(a) {
  resetForm(); editing = a;
  for (const k of ['name', 'category', 'tagline', 'description', 'version', 'requirements', 'whatsNew']) $('#' + k).value = a[k] || '';
  $('#formTitle').textContent = t('dv.editTitle', { n: a.name }); $('#submitBtn').textContent = t('dv.resubmit'); $('#cancelEdit').hidden = false;
  $('#dropS').textContent = t('dv.keepFile', { f: a.fileName || t('dv.extLink') });
  scrollTo({ top: $('#appForm').offsetTop - 80, behavior: 'smooth' });
}
$('#cancelEdit').onclick = () => { resetForm(); msg('', ''); };

async function iconToPng(file) {
  const url = URL.createObjectURL(file);
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Invalid icon image')); i.src = url; });
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  const s = Math.min(img.width, img.height); x.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 256, 256);
  URL.revokeObjectURL(url); return c.toDataURL('image/png');
}

$('#appForm').addEventListener('submit', async e => {
  e.preventDefault(); const btn = $('#submitBtn'); btn.disabled = true; msg('info', t('dv.submitting'));
  try {
    const f = id => $('#' + id).value.trim(), isNew = !editing;
    if (isNew && mode === 'upload' && !sappFile) throw new Error(t('dv.errChoose'));
    if (mode === 'link' && f('extUrl') && !/^https?:\/\//i.test(f('extUrl'))) throw new Error(t('dv.errUrl'));
    if (isNew && mode === 'link' && !f('extUrl')) throw new Error(t('dv.errUrl2'));
    if (sappFile && sappFile.size > 50 * 1024 * 1024) throw new Error(t('dv.errSize'));
    const files = {};
    if (mode === 'upload' && sappFile) files.sapp = sappFile;
    if ($('#icon').files[0]) files.icon = { dataUrl: await iconToPng($('#icon').files[0]) };
    if ($('#shots').files.length) files.shots = [...$('#shots').files].slice(0, 4);
    const base = { name: f('name'), category: $('#category').value, tagline: f('tagline'), description: $('#description').value.trim(), version: f('version'),
      requirements: f('requirements'), whatsNew: $('#whatsNew').value.trim(), externalUrl: mode === 'link' ? f('extUrl') : null };
    let saved;
    if (!isNew) saved = await SP.save({ ...base, id: editing.id, isNew: false }, files);
    else {
      let id = slugify(base.name); if (id.length < 2) id += '-app';
      for (let i = 0; i < 4; i++) {
        try { saved = await SP.save({ ...base, id, isNew: true }, files); break; }
        catch (err) { if (!/duplicate|already exists|23505/i.test(err.message) || i === 3) throw err; id = slugify(base.name) + '-' + Math.random().toString(36).slice(2, 6); }
      }
    }
    msg('ok', `<b>${isNew ? t('dv.okNew') : t('dv.okEdit')}</b> ${t('dv.okMsg', { n: esc(saved.name), st: `<span class="st pending">${t('st.pending')}</span>` })}`);
    resetForm(); await refresh();
  } catch (err) { msg('err', esc(err.message || String(err))); }
  finally { btn.disabled = false; }
});
