/* Spring ID + data layer.
 * - "supabase" mode: real accounts, database and private file storage (Supabase REST, no SDK).
 * - "demo" mode: everything is kept in this browser (localStorage) so the whole flow can be tried. */
(function () {
  const CFG = window.SPRING_CONFIG || {};
  const MODE = (CFG.supabaseUrl && CFG.supabaseAnonKey) ? 'supabase' : 'demo';
  const mem = {};
  const ls = {
    get(k) { if (k in mem) return mem[k]; try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); delete mem[k]; } catch (e) { mem[k] = v; } },
    del(k) { delete mem[k]; try { localStorage.removeItem(k); } catch (e) {} }
  };
  const listeners = [];
  const SP = { mode: MODE, user: null, cfg: CFG, onChange(f) { listeners.push(f); } };
  const setUser = u => { SP.user = u; listeners.forEach(f => { try { f(u); } catch (e) {} }); };
  const safeName = n => String(n).replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'file';
  const readDataURL = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(new Error('Could not read the file')); r.readAsDataURL(f); });
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'u-' + Math.random().toString(36).slice(2));
  const now = () => new Date().toISOString();

  const snapshotOf = a => ({ name: a.name, tagline: a.tagline, description: a.description, category: a.category, version: a.version,
    requirements: a.requirements, whatsNew: a.whatsNew, developer: a.developer, fileName: a.fileName, size: a.size,
    filePath: a.filePath, externalUrl: a.externalUrl, iconPath: a.iconPath, screenshotPaths: a.screenshotPaths || [], updated: now() });
  const publicFromSnapshot = (id, s) => ({ id, name: s.name, tagline: s.tagline, description: s.description, category: s.category, version: s.version,
    developer: s.developer, icon: s.iconPath || null, file: s.externalUrl || s.filePath || null, fileName: s.fileName, size: s.size,
    updated: s.updated, requirements: s.requirements, whatsNew: s.whatsNew, screenshots: s.screenshotPaths || [] });
  SP.snapshotOf = snapshotOf;

  /* ======================= DEMO BACKEND ======================= */
  const DB = 'spring.demo.db', SES = 'spring.demo.session';
  const tiny = 'data:text/plain;base64,' + btoa('Spring App Store demo file');
  function demoSeed() {
    return { users: [
      { id: 'u-admin', email: 'admin@spring.test', password: 'admin1234', name: 'Spring Team', isAdmin: true },
      { id: 'u-dev', email: 'dev@spring.test', password: 'dev12345', name: 'Pixel Studio', isAdmin: false } ],
      apps: [{ id: 'sketch-pad', name: 'Sketch Pad', tagline: 'Doodle, draw and share.', description: 'A simple drawing app with layers and brushes.\nThis is a sample submission waiting for review.',
        category: 'Entertainment', version: '1.0', requirements: 'Requires Spring Launcher', whatsNew: 'First release', developerId: 'u-dev', developer: 'Pixel Studio',
        filePath: tiny, fileName: 'sketch-pad.sapp', size: 26, externalUrl: null, iconPath: null, screenshotPaths: [], status: 'pending', rejectReason: null,
        published: null, created: now(), updated: now() }] };
  }
  const dbLoad = () => { let d = null; try { d = JSON.parse(ls.get(DB) || 'null'); } catch (e) {} if (!d) { d = demoSeed(); dbSave(d); } return d; };
  const dbSave = d => ls.set(DB, JSON.stringify(d));
  const pubUser = u => u && ({ id: u.id, email: u.email, name: u.name, isAdmin: !!u.isAdmin });
  const sizeLimit = 1.2 * 1024 * 1024;
  async function demoData(f) { return f && f.size <= sizeLimit ? readDataURL(f) : null; }

  const demo = {
    async init() { const s = ls.get(SES); const u = s && dbLoad().users.find(x => x.id === s); setUser(pubUser(u) || null); },
    async signUp({ email, password, name }) {
      const d = dbLoad(); email = email.trim().toLowerCase();
      if (d.users.some(u => u.email === email)) throw new Error('A Spring ID with this email already exists.');
      const u = { id: uid(), email, password, name: name.trim() || email.split('@')[0], isAdmin: false };
      d.users.push(u); dbSave(d); ls.set(SES, u.id); setUser(pubUser(u)); return { user: pubUser(u) };
    },
    async signIn(email, password) {
      const u = dbLoad().users.find(x => x.email === email.trim().toLowerCase() && x.password === password);
      if (!u) throw new Error('Incorrect email or password.');
      ls.set(SES, u.id); setUser(pubUser(u)); return pubUser(u);
    },
    async signOut() { ls.del(SES); setUser(null); },
    async resetPassword() { return { demo: true }; },
    async updatePassword() { return true; },
    async listMine() { return dbLoad().apps.filter(a => a.developerId === SP.user.id).sort((a, b) => b.updated.localeCompare(a.updated)); },
    async listAll() { if (!SP.user || !SP.user.isAdmin) throw new Error('Reviewers only'); return dbLoad().apps.slice().sort((a, b) => b.updated.localeCompare(a.updated)); },
    async save(entry, files = {}) {
      const d = dbLoad(); let a = d.apps.find(x => x.id === entry.id);
      if (a && a.developerId !== SP.user.id && !SP.user.isAdmin) throw new Error('Not your app.');
      if (!a) { a = { id: entry.id, developerId: SP.user.id, developer: SP.user.name, created: now(), published: null, screenshotPaths: [], iconPath: null, filePath: null, externalUrl: null }; d.apps.push(a); }
      Object.assign(a, { name: entry.name, tagline: entry.tagline, description: entry.description, category: entry.category, version: entry.version,
        requirements: entry.requirements, whatsNew: entry.whatsNew, status: 'pending', rejectReason: null, updated: now() });
      if (files.sapp) { a.filePath = await demoData(files.sapp); a.fileName = safeName(files.sapp.name); a.size = files.sapp.size; a.externalUrl = null; }
      else if (entry.externalUrl) { a.externalUrl = entry.externalUrl; a.filePath = null; a.fileName = entry.externalUrl.split('/').pop().split('?')[0]; a.size = null; }
      if (files.icon) a.iconPath = files.icon.dataUrl;
      if (files.shots && files.shots.length) a.screenshotPaths = (await Promise.all(files.shots.map(demoData))).filter(Boolean);
      dbSave(d); return a;
    },
    async remove(id) { const d = dbLoad(); const a = d.apps.find(x => x.id === id); if (!a || (a.developerId !== SP.user.id && !SP.user.isAdmin)) throw new Error('Not allowed'); d.apps = d.apps.filter(x => x.id !== id); dbSave(d); },
    async review(id, decision, reason) {
      if (!SP.user || !SP.user.isAdmin) throw new Error('Reviewers only');
      const d = dbLoad(); const a = d.apps.find(x => x.id === id); if (!a) throw new Error('App not found');
      a.status = decision; a.rejectReason = decision === 'rejected' ? (reason || '') : null; a.reviewedAt = now();
      if (decision === 'approved') a.published = snapshotOf(a);
      dbSave(d); return a;
    },
    async reviewFileUrl(a) { return a.externalUrl || a.filePath || null; },
    mergeDemoPublished(list) {
      const m = new Map(list.map(a => [a.id, a]));
      dbLoad().apps.forEach(a => { if (a.published) m.set(a.id, publicFromSnapshot(a.id, a.published)); });
      return [...m.values()];
    }
  };

  /* ======================= SUPABASE BACKEND ======================= */
  const S = { url: (CFG.supabaseUrl || '').replace(/\/$/, ''), key: CFG.supabaseAnonKey || '' };
  const SBS = 'spring.sb.session';
  let sess = null; try { sess = JSON.parse(ls.get(SBS) || 'null'); } catch (e) {}
  const errMsg = (j, r) => (j && (j.msg || j.message || j.error_description || j.error)) || ('Error ' + r.status);
  async function authCall(path, body, method = 'POST', bearer) {
    const r = await fetch(S.url + '/auth/v1/' + path, { method, headers: { apikey: S.key, 'Content-Type': 'application/json', ...(bearer ? { Authorization: 'Bearer ' + bearer } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const t = await r.text(); let j = null; try { j = t ? JSON.parse(t) : null; } catch (e) {}
    if (!r.ok) throw new Error(errMsg(j, r)); return j;
  }
  function storeSession(j) {
    if (!j || !j.access_token) return false;
    sess = { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: j.expires_at || (Math.floor(Date.now() / 1000) + (j.expires_in || 3600)), user: j.user || (sess && sess.user) };
    ls.set(SBS, JSON.stringify(sess)); return true;
  }
  async function token() {
    if (!sess) return null;
    if (sess.expires_at - 60 < Date.now() / 1000) {
      try { storeSession(await authCall('token?grant_type=refresh_token', { refresh_token: sess.refresh_token })); }
      catch (e) { sess = null; ls.del(SBS); setUser(null); return null; }
    }
    return sess.access_token;
  }
  async function rest(path, opt = {}) {
    const tok = await token();
    const r = await fetch(S.url + '/rest/v1/' + path, { ...opt, headers: { apikey: S.key, Authorization: 'Bearer ' + (tok || S.key), 'Content-Type': 'application/json', ...(opt.headers || {}) } });
    const t = await r.text(); let j = null; try { j = t ? JSON.parse(t) : null; } catch (e) {}
    if (!r.ok) throw new Error(errMsg(j, r) + (j && j.code === '23505' ? ' (an app with this name already exists)' : '')); return j;
  }
  async function upload(path, file) {
    const tok = await token();
    const r = await fetch(S.url + '/storage/v1/object/submissions/' + path.split('/').map(encodeURIComponent).join('/'), { method: 'POST',
      headers: { apikey: S.key, Authorization: 'Bearer ' + tok, 'x-upsert': 'true', 'Content-Type': file.type || 'application/octet-stream' }, body: file });
    if (!r.ok) { let j = null; try { j = await r.json(); } catch (e) {} throw new Error('Upload failed: ' + errMsg(j, r)); }
    return path;
  }
  const fromRow = r => ({ id: r.id, name: r.name, tagline: r.tagline, description: r.description, category: r.category, version: r.version, requirements: r.requirements,
    whatsNew: r.whats_new, developerId: r.developer_id, developer: r.developer_name, filePath: r.file_path, fileName: r.file_name, size: r.file_size, externalUrl: r.external_url,
    iconPath: r.icon_path, screenshotPaths: r.screenshot_paths || [], status: r.status, rejectReason: r.reject_reason, published: r.published, created: r.created_at, updated: r.updated_at });
  async function loadProfile() {
    if (!sess || !sess.user) return setUser(null);
    try {
      const p = (await rest('profiles?id=eq.' + sess.user.id + '&select=display_name,is_admin'))[0] || {};
      setUser({ id: sess.user.id, email: sess.user.email, name: p.display_name || sess.user.email.split('@')[0], isAdmin: !!p.is_admin });
    } catch (e) { setUser(null); }
  }
  const supa = {
    async init() {
      if (location.hash.includes('access_token=')) {
        const p = new URLSearchParams(location.hash.slice(1));
        storeSession({ access_token: p.get('access_token'), refresh_token: p.get('refresh_token'), expires_in: +p.get('expires_in') || 3600 });
        try { sess.user = await authCall('user', null, 'GET', sess.access_token); ls.set(SBS, JSON.stringify(sess)); } catch (e) {}
        SP.authEvent = p.get('type') || 'signin';
        history.replaceState(null, '', location.pathname + location.search);
      }
      await loadProfile();
    },
    async signUp({ email, password, name }) {
      const redirect = location.origin + location.pathname.replace(/[^/]*$/, '') + 'signin.html';
      const j = await authCall('signup?redirect_to=' + encodeURIComponent(redirect), { email: email.trim(), password, data: { display_name: name.trim() } });
      if (storeSession(j)) { await loadProfile(); return { user: SP.user }; }
      return { needsConfirmation: true };
    },
    async signIn(email, password) { storeSession(await authCall('token?grant_type=password', { email: email.trim(), password })); await loadProfile(); return SP.user; },
    async signOut() { try { if (sess) await authCall('logout', null, 'POST', sess.access_token); } catch (e) {} sess = null; ls.del(SBS); setUser(null); },
    async resetPassword(email) { await authCall('recover?redirect_to=' + encodeURIComponent(location.origin + location.pathname.replace(/[^/]*$/, '') + 'signin.html'), { email: email.trim() }); return { ok: true }; },
    async updatePassword(pw) { await authCall('user', { password: pw }, 'PUT', await token()); return true; },
    async listMine() { return (await rest('apps?developer_id=eq.' + SP.user.id + '&order=updated_at.desc')).map(fromRow); },
    async listAll() { return (await rest('apps?order=updated_at.desc')).map(fromRow); },
    async save(entry, files = {}) {
      const base = SP.user.id + '/' + entry.id + '/', stamp = Date.now(), row = { name: entry.name, tagline: entry.tagline, description: entry.description,
        category: entry.category, version: entry.version, requirements: entry.requirements, whats_new: entry.whatsNew, developer_name: SP.user.name };
      if (files.sapp) { const n = safeName(files.sapp.name); row.file_path = await upload(base + stamp + '-' + n, files.sapp); row.file_name = n; row.file_size = files.sapp.size; row.external_url = null; }
      else if (entry.externalUrl) { row.external_url = entry.externalUrl; row.file_path = null; row.file_name = entry.externalUrl.split('/').pop().split('?')[0]; row.file_size = null; }
      if (files.icon) { const b = await (await fetch(files.icon.dataUrl)).blob(); row.icon_path = await upload(base + 'icon-' + stamp + '.png', new File([b], 'icon.png', { type: 'image/png' })); }
      if (files.shots && files.shots.length) { row.screenshot_paths = []; for (let i = 0; i < files.shots.length; i++) row.screenshot_paths.push(await upload(base + 'shot-' + stamp + '-' + i + '-' + safeName(files.shots[i].name), files.shots[i])); }
      const rows = entry.isNew ? await rest('apps', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ id: entry.id, ...row }) })
        : await rest('apps?id=eq.' + encodeURIComponent(entry.id), { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify(row) });
      return fromRow(rows[0]);
    },
    async remove(id) { await rest('apps?id=eq.' + encodeURIComponent(id), { method: 'DELETE' }); },
    async review(id, decision, reason) {
      const a = (await rest('apps?id=eq.' + encodeURIComponent(id))).map(fromRow)[0]; if (!a) throw new Error('App not found');
      const patch = { status: decision, reject_reason: decision === 'rejected' ? (reason || '') : null, reviewed_at: now(), reviewed_by: SP.user.id };
      if (decision === 'approved') patch.published = snapshotOf(a);
      return fromRow((await rest('apps?id=eq.' + encodeURIComponent(id), { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify(patch) }))[0]);
    },
    async reviewFileUrl(a) {
      if (a.externalUrl) return a.externalUrl; if (!a.filePath) return null;
      const r = await fetch(S.url + '/storage/v1/object/sign/submissions/' + a.filePath.split('/').map(encodeURIComponent).join('/'), { method: 'POST',
        headers: { apikey: S.key, Authorization: 'Bearer ' + await token(), 'Content-Type': 'application/json' }, body: JSON.stringify({ expiresIn: 3600 }) });
      const j = await r.json(); if (!r.ok) throw new Error(errMsg(j, r)); return S.url + '/storage/v1' + j.signedURL;
    },
    async signedAsset(path) { return supa.reviewFileUrl({ filePath: path }); },
    mergeDemoPublished: l => l
  };

  Object.assign(SP, MODE === 'supabase' ? supa : demo);
  SP.ready = SP.init().catch(() => {});
  window.SP = SP;
})();
