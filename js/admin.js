renderChrome('dev'); document.title = t('ad.title');
let ALL = [], tab = 'pending';
const msg = (ty, h) => $('#msg').innerHTML = h ? `<div class="msg ${ty}">${h}</div>` : '';
const GH = () => { const c = SP.cfg.github || {}; const d = { owner: c.owner, repo: c.repo, token: '', workflow: c.workflow || 'deploy.yml', ref: c.ref || 'main' };
  try { const s = JSON.parse(localStorage.getItem('spring.gh') || '{}'); return { ...d, owner: s.owner || d.owner, repo: s.repo || d.repo, token: s.token || '' }; } catch (e) { return d; } };

SP.ready.then(async () => {
  if (!SP.user) return;
  if (!SP.user.isAdmin) { $('#gateMsg').textContent = t('ad.gate2'); return; }
  $('#gate').hidden = true; $('#panel').hidden = false; $('#who').textContent = '· ' + SP.user.name;
  const g = GH(); if (!g.owner && location.hostname.endsWith('.github.io')) { g.owner = location.hostname.split('.')[0]; g.repo = location.pathname.split('/').filter(Boolean)[0] || location.hostname; }
  $('#gho').value = g.owner || ''; $('#ghr').value = g.repo || ''; $('#ght').value = g.token || '';
  $$('#tabs button').forEach(b => b.onclick = () => { tab = b.dataset.s; $$('#tabs button').forEach(x => x.classList.toggle('on', x === b)); render(); });
  await refresh();
});
async function refresh() { try { ALL = await SP.listAll(); } catch (e) { msg('err', esc(e.message)); } render(); }

function render() {
  const n = s => ALL.filter(a => a.status === s).length;
  $('#stats').innerHTML = `<div><b>${n('pending')}</b>${t('ad.pending').toLowerCase()}</div><div><b>${n('approved')}</b>${t('ad.approved').toLowerCase()}</div><div><b>${n('rejected')}</b>${t('ad.rejected').toLowerCase()}</div><div><b>${ALL.length}</b>${t('ad.total')}</div>`;
  const list = ALL.filter(a => tab === 'all' || a.status === tab);
  $('#list').innerHTML = list.length ? list.map(a => `<div class="rev" data-id="${esc(a.id)}">
    ${dashIcon(a, 56)}
    <div class="t"><b>${esc(a.name)}</b> <span class="meta">v${esc(a.version)} · ${esc(catName(a.category))}</span> ${statusBadge(a)}
      <div class="meta">${t('ad.by', { d: esc(a.developer) })} · ${a.externalUrl ? t('dv.extLink') : esc(a.fileName || t('ad.nofile')) + ' · ' + fmtSize(a.size)} · ${t('ad.updated', { d: fmtDate(a.updated) })}${a.published ? ' · ' + t('ad.live', { v: esc(a.published.version) }) : ''}</div>
      <div class="desc">${esc(a.tagline ? a.tagline + '\n' : '')}${esc(a.description || '')}</div>
      ${a.status === 'rejected' && a.rejectReason ? `<div class="meta">${t('ad.reason', { r: esc(a.rejectReason) })}</div>` : ''}
      <div class="rej" hidden><textarea rows="2" placeholder="${esc(t('ad.reasonPh'))}"></textarea></div></div>
    <div class="acts">
      <button class="pill gray sm2" data-act="file">${t('ad.dlTest')}</button>
      ${a.status !== 'approved' ? `<button class="pill sm2" data-act="approve">${t('ad.approve')}</button>` : ''}
      ${a.status !== 'rejected' ? `<button class="pill red sm2" data-act="reject">${t('ad.reject')}</button>` : ''}
      <button class="pill gray sm2" data-act="del">${t('dv.del')}</button></div></div>`).join('')
    : `<div class="empty" style="border:0;box-shadow:none">${t('ad.nothing')}</div>`;
  hydrateIcons($('#list'), list, 56);
  $$('#list .rev').forEach(row => { const a = ALL.find(x => x.id === row.dataset.id); $$('button', row).forEach(b => b.onclick = () => act(a, b, row)); });
}
async function act(a, b, row) {
  try {
    if (b.dataset.act === 'file') { const u = await SP.reviewFileUrl(a); if (!u) return msg('err', t('ad.noFileMsg')); const l = document.createElement('a'); l.href = u; l.download = a.fileName || 'app.sapp'; l.target = '_blank'; l.rel = 'noopener'; document.body.appendChild(l); l.click(); l.remove(); return; }
    if (b.dataset.act === 'approve') { b.disabled = true; await SP.review(a.id, 'approved'); msg('ok', t('ad.approvedMsg', { n: esc(a.name) })); await afterApprove(); await refresh(); return; }
    if (b.dataset.act === 'reject') {
      const box = $('.rej', row);
      if (box.hidden) { box.hidden = false; b.textContent = t('ad.confirmReject'); return; }
      await SP.review(a.id, 'rejected', $('textarea', box).value.trim()); msg('ok', t('ad.rejectedMsg', { n: esc(a.name) })); await refresh(); return;
    }
    if (b.dataset.act === 'del') {
      if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = t('dv.confirmDel'); setTimeout(() => { b.dataset.sure = ''; b.textContent = t('dv.del'); }, 3500); return; }
      await SP.remove(a.id); msg('ok', t('ad.deletedMsg', { n: esc(a.name) }) + (a.published ? t('ad.deletedLive') : '')); await refresh();
    }
  } catch (e) { msg('err', esc(e.message || String(e))); }
}
async function dispatch() {
  const g = GH(); if (!g.owner || !g.repo || !g.token) throw new Error('missing');
  const r = await fetch(`https://api.github.com/repos/${g.owner}/${g.repo}/actions/workflows/${g.workflow}/dispatches`, { method: 'POST',
    headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + g.token, 'Content-Type': 'application/json' }, body: JSON.stringify({ ref: g.ref }) });
  if (!r.ok) { let j = {}; try { j = await r.json(); } catch (e) {} throw new Error(j.message || ('GitHub error ' + r.status)); }
}
async function afterApprove() {
  const m = $('#msg').firstChild;
  if (SP.mode === 'demo') { m.insertAdjacentHTML('beforeend', t('ad.afterLocal')); return; }
  try { await dispatch(); m.insertAdjacentHTML('beforeend', t('ad.afterNow')); }
  catch (e) { m.insertAdjacentHTML('beforeend', t('ad.afterNext')); }
}
$('#dForm').onsubmit = async e => {
  e.preventDefault(); localStorage.setItem('spring.gh', JSON.stringify({ owner: $('#gho').value.trim(), repo: $('#ghr').value.trim(), token: $('#ght').value.trim() }));
  const m = $('#dMsg');
  try { await dispatch(); m.innerHTML = `<div class="msg ok">${t('ad.deployOk')}</div>`; }
  catch (err) { m.innerHTML = `<div class="msg err">${err.message === 'missing' ? t('ad.deployFill') : esc(err.message)}</div>`; }
};
