const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const state = { downloads: new Map(), settings: null, probe: null };
const LIBRARY = ['done', 'expired'];
const ACTIVE = ['queued', 'downloading', 'processing', 'paused', 'error', 'cancelled'];

// ---------- formatting ----------
function bytes(n) {
  if (!n) return '—';
  const u = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(u.length - 1, Math.floor(Math.log(n) / Math.log(1024)));
  return `${(n / 1024 ** i).toFixed(i > 1 ? 1 : 0)} ${u[i]}`;
}
function clock(s) {
  if (s == null) return '';
  s = Math.round(s);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  return (h ? `${h}:${String(m).padStart(2, '0')}` : m) + ':' + String(x).padStart(2, '0');
}
// Wording and symbols that differ between the two designs; v2.css shows one of each.
const two = (v1, v2) => `<span class="only-v1">${v1}</span><span class="only-v2">${v2}</span>`;
function spell(s) {
  s = Math.round(s);
  const n = (x, word) => `${x} ${word}${x === 1 ? '' : 's'}`;
  return s < 60 ? n(s, 'second') : s < 3600 ? n(Math.round(s / 60), 'minute') : `${Math.floor(s / 3600)} h ${Math.round((s % 3600) / 60)} min`;
}
const ICONS = {
  '❚❚': 'M6 3.5v9M10 3.5v9', '■': 'M4 4h8v8H4z', '▶': 'M5 3.500v9l7-4.500z', '↻': 'M13 8a5 5 0 1 1-1.500-3.600M13 2.500v3h-3',
  '✕': 'm4 4 8 8M12 4l-8 8', '⤓': 'M8 2.500v8M4.500 7.500 8 11l3.500-3.500M3 13.500h10', '↗': 'M2 4.500h4.500L8 6h6v7H2z',
};
const sym = (c) => two(c, `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="display:block" aria-hidden="true"><path d="${ICONS[c]}"/></svg>`);
const site = (d) => (d.extractor || (() => { try { return new URL(d.url).hostname.replace(/^www\./, ''); } catch { return ''; } })());

// ---------- api ----------
async function api(path, opts = {}) {
  const res = await fetch(path, {
    ...opts,
    headers: { 'content-type': 'application/json' },
    method: opts.method || (opts.body ? 'POST' : 'GET'),
    body: opts.body ? JSON.stringify(opts.body) : opts.method && opts.method !== 'GET' ? '{}' : undefined,
  });
  if (res.status === 401) { location.href = '/login'; throw new Error('Please log in.'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || res.statusText);
  return data;
}
const act = (id, action) => api(`/api/downloads/${id}/${action}`, { method: 'POST' });

// ---------- probe ----------
const out = $('#probe-out');

$('#probe-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const url = $('#url').value.trim();
  const btn = $('#probe-btn');
  btn.disabled = true;
  out.innerHTML = `<div class="notice loading"><i></i><span>${two('Probing', 'Looking at')} ${esc(new URL(url).hostname)} …</span></div>`;
  try {
    state.probe = await api('/api/probe', { body: { url } });
    state.probe.kind === 'playlist' ? renderPlaylist(state.probe) : renderVideo(state.probe);
    api('/api/settings').then((s) => ($('#cookie-warn').hidden = s.cookiesWorking !== false)).catch(() => {});
  } catch (err) {
    out.innerHTML = `<div class="notice err"><b>Couldn't read that link.</b> ${esc(err.message)}</div>`;
  } finally {
    btn.disabled = false;
  }
});

function qualityChips(qs, name) {
  const def = state.settings?.defaultQuality || 'best';
  const pick = qs.some((q) => q.id === def) ? def : qs[0].id;
  return `<div class="chips" role="radiogroup">${qs.map((q) => `
    <label><input type="radio" name="${name}" value="${q.id}" ${q.id === pick ? 'checked' : ''}>
      <span>${esc(q.label)}<small>${q.size ? '≈ ' + bytes(q.size) : '&nbsp;'}</small></span></label>`).join('')}</div>`;
}

// Pictures come from the video's own site, which may refuse or forget them: show a play sign instead of a blank.
document.addEventListener('error', (e) => {
  if (!(e.target instanceof HTMLImageElement)) return;
  e.target.dataset.failed = e.target.getAttribute('src');
  e.target.hidden = true;
}, true);

function renderVideo(v) {
  out.innerHTML = `
    <article class="card">
      <a class="poster" href="${esc(v.url)}" target="_blank" rel="noopener noreferrer" aria-label="Open the video page">${v.thumbnail ? `<img src="${esc(v.thumbnail)}" alt="" referrerpolicy="no-referrer">` : ''}</a>
      <form class="body" id="grab">
        <p class="by">${esc(v.extractor)} · ${esc(v.uploader || 'unknown')} · ${clock(v.duration)}</p>
        <h3>${esc(v.title)}</h3>
        ${qualityChips(v.qualities, 'q')}
        <button class="go" type="submit">${two('Siphon it →', 'Download')}</button>
      </form>
    </article>`;
  $('#grab').addEventListener('submit', async (e) => {
    e.preventDefault();
    const quality = new FormData(e.target).get('q');
    const { qualities, kind, ...meta } = v;
    await queueItems([{ ...meta, quality }]);
  });
}

function renderPlaylist(p) {
  const qs = [{ id: 'best', label: 'Best' }, { id: '1080', label: '1080p' }, { id: '720', label: '720p' },
    { id: '480', label: '480p' }, { id: 'audio', label: 'MP3' }];
  out.innerHTML = `
    <form class="plist" id="grab">
      <header>
        <h3>${esc(p.title || 'Playlist')} <small class="by">· ${p.entries.length} items</small></h3>
        <label><input type="checkbox" id="all" checked> Select all</label>
      </header>
      <ul>${p.entries.map((e, i) => `
        <li><label><input type="checkbox" name="pick" value="${i}" checked>
          <span class="n">${String(i + 1).padStart(3, '0')}</span>
          <span class="t">${esc(e.title || e.url)}</span><span class="n">${clock(e.duration)}</span></label></li>`).join('')}
      </ul>
      <footer>${qualityChips(qs, 'q')}<button class="go" type="submit">${two('Queue selected →', 'Download selected')}</button></footer>
    </form>`;
  $('#all').addEventListener('change', (e) => out.querySelectorAll('[name=pick]').forEach((c) => (c.checked = e.target.checked)));
  $('#grab').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const quality = fd.get('q');
    const items = fd.getAll('pick').map((i) => ({ ...p.entries[+i], uploader: p.uploader, quality }));
    if (items.length) await queueItems(items);
  });
}

async function queueItems(items) {
  try {
    await api('/api/downloads', { body: { items } });
    out.innerHTML = `<div class="notice">Queued <b>${items.length}</b> item${items.length > 1 ? 's' : ''}. Paste another link whenever you like.</div>`;
    $('#url').value = '';
    switchTab('queue');
    setTimeout(() => out.firstElementChild?.classList.contains('notice') && (out.innerHTML = ''), 4000);
  } catch (err) {
    out.innerHTML = `<div class="notice err">${esc(err.message)}</div>`;
  }
}

// ---------- rows ----------
const tpl = $('#row-tpl');
const rowEls = new Map();

function opsFor(d) {
  const b = (a, icon, label, cls = '') => `<button data-act="${a}" title="${label}" aria-label="${label}" class="${cls}">${sym(icon)}</button>`;
  switch (d.status) {
    case 'downloading': return b('pause', '❚❚', 'Pause') + b('cancel', '■', 'Cancel', 'danger');
    case 'queued': return b('pause', '❚❚', 'Hold') + b('cancel', '■', 'Cancel', 'danger');
    case 'processing': return '';
    case 'paused': return b('resume', '▶', 'Resume') + b('cancel', '■', 'Cancel', 'danger');
    case 'error': case 'cancelled': return b('resume', '↻', 'Retry') + b('delete', '✕', 'Remove', 'danger');
    case 'done': return (state.hosted
      ? `<a class="dl" href="/api/downloads/${d.id}/file" download title="Download file" aria-label="Download file">${sym('⤓')}</a>`
      : b('reveal', '↗', 'Show in Finder')) + b('delete', '✕', 'Remove from library', 'danger');
    case 'expired': return b('delete', '✕', 'Remove from library', 'danger');
  }
  return '';
}

function makeRow(d) {
  const li = tpl.content.firstElementChild.cloneNode(true);
  li.dataset.id = d.id;
  $('.idx', li).textContent = `#${String(d.id).padStart(4, '0')}`;
  $('.bar', li).innerHTML = '<i></i>'.repeat(40);
  li.addEventListener('click', onRowAction);
  return li;
}

function paintRow(li, d) {
  // Title/thumbnail can arrive after the row exists (one-click adds from the extension).
  for (const img of li.querySelectorAll('img')) {
    if (d.thumbnail && img.getAttribute('src') !== d.thumbnail) img.src = d.thumbnail;
    img.hidden = !d.thumbnail || img.dataset.failed === d.thumbnail;
  }
  $('.thumb', li).href = d.url;
  $('.thumb', li).style.setProperty('--p', `${d.progress}%`);
  $('.dur', li).textContent = clock(d.duration);
  $('.title', li).textContent = d.title || d.url;
  $('.title', li).href = d.url;
  li.dataset.status = d.status;
  const q = d.quality === 'audio' ? 'MP3' : d.quality === 'best' ? two('BEST', 'Best quality') : d.quality + two('P', 'p');
  $('.sub', li).innerHTML = `${esc(site(d))} · ${esc(d.uploader || '')} · <b>${q}</b>`;

  const cells = $('.bar', li).children;
  const filled = Math.round((d.progress / 100) * 40);
  for (let i = 0; i < 40; i++) {
    cells[i].className = i < filled ? 'on' : i === filled && d.status === 'downloading' ? 'live' : '';
  }

  const s = [];
  if (d.status === 'error') s.push(`<span class="err">${esc(d.error)}</span>`);
  else {
    s.push(`<span>${d.progress.toFixed(1)}%</span>`);
    s.push(`<span>${bytes(d.downloaded)} ${two('/', 'of')} ${bytes(d.total)}</span>`);
    if (d.speed) s.push(`<span>${bytes(d.speed)}/s</span>`);
    if (d.eta != null && d.status === 'downloading') s.push(`<span>${two(`ETA ${clock(d.eta)}`, `${spell(d.eta)} left`)}</span>`);
    if (d.frag_count) s.push(`<span>chunk ${d.frag_index}${two('/', ' of ')}${d.frag_count}</span>`);
    if (d.status === 'done' && d.finished_at) s.push(`<span>saved ${esc(d.finished_at)}</span>`);
  }
  $('.stats', li).innerHTML = s.join('');

  const stamp = $('.stamp', li);
  stamp.dataset.s = d.status;
  stamp.innerHTML = { downloading: two('Pulling', 'Downloading'), processing: 'Merging', error: two('error', 'Failed') }[d.status] || d.status;
  $('.ops', li).innerHTML = opsFor(d);
}

async function onRowAction(e) {
  const btn = e.target.closest('button[data-act]');
  if (!btn) return;
  const id = +e.currentTarget.dataset.id;
  const a = btn.dataset.act;
  btn.disabled = true;
  try {
    if (a === 'delete') await api(`/api/downloads/${id}`, { method: 'DELETE' });
    else await act(id, a);
  } catch (err) { alert(err.message); }
  btn.disabled = false;
}

function upsert(d) {
  state.downloads.set(d.id, d);
  let li = rowEls.get(d.id);
  if (!li) rowEls.set(d.id, (li = makeRow(d)));
  paintRow(li, d);
  place(li, d);
  refreshCounts();
}

function place(li, d) {
  const list = LIBRARY.includes(d.status) ? $('#library') : $('#queue');
  if (li.parentElement !== list) {
    // keep newest first: insert before the first row with a smaller id
    const after = [...list.children].find((x) => +x.dataset.id < d.id);
    list.insertBefore(li, after || null);
  }
  if (list.id === 'library') filterLibrary();
}

function drop(id) {
  state.downloads.delete(id);
  rowEls.get(id)?.remove();
  rowEls.delete(id);
  refreshCounts();
}

function refreshCounts() {
  const all = [...state.downloads.values()];
  const by = (s) => all.filter((d) => d.status === s).length;
  const active = all.filter((d) => d.status === 'downloading' || d.status === 'processing').length;
  $('#m-active').textContent = active;
  $('#m-queued').textContent = by('queued');
  $('#m-done').textContent = by('done');
  $('#m-speed').textContent = (bytes(all.reduce((n, d) => n + (d.status === 'downloading' ? d.speed || 0 : 0), 0)).replace('—', '0 B')) + '/s';
  const qn = all.filter((d) => ACTIVE.includes(d.status)).length;
  $('#c-queue').textContent = qn;
  const lib = all.filter((d) => LIBRARY.includes(d.status)).length;
  $('#c-library').textContent = lib;
  $('#queue-empty').hidden = qn > 0;
  $('#library-empty').hidden = lib > 0;
  document.title = active ? `(${active}) Siphon` : state.hosted ? 'Siphon' : 'Siphon — local download manager';
}

function filterLibrary() {
  const q = $('#lib-search').value.toLowerCase();
  for (const li of $('#library').children) {
    const d = state.downloads.get(+li.dataset.id);
    li.hidden = q && !`${d.title} ${d.uploader}`.toLowerCase().includes(q);
  }
}
$('#lib-search').addEventListener('input', filterLibrary);
$('#open-folder').addEventListener('click', () => api('/api/folder', { method: 'POST' }).catch((e) => alert(e.message)));

// bulk actions
document.querySelectorAll('[data-bulk]').forEach((b) => b.addEventListener('click', async () => {
  const all = [...state.downloads.values()];
  const mode = b.dataset.bulk;
  const jobs = mode === 'pause' ? all.filter((d) => ['downloading', 'queued'].includes(d.status)).map((d) => act(d.id, 'pause'))
    : mode === 'resume' ? all.filter((d) => d.status === 'paused').map((d) => act(d.id, 'resume'))
    : all.filter((d) => ['cancelled', 'error'].includes(d.status)).map((d) => api(`/api/downloads/${d.id}`, { method: 'DELETE' }));
  await Promise.allSettled(jobs);
}));

// ---------- tabs ----------
function switchTab(name) {
  document.querySelectorAll('[role=tab]').forEach((t) => t.setAttribute('aria-selected', t.dataset.tab === name));
  document.querySelectorAll('.panel').forEach((p) => (p.hidden = p.id !== `tab-${name}`));
}
document.querySelectorAll('[role=tab]').forEach((t) => t.addEventListener('click', () => switchTab(t.dataset.tab)));

// ---------- settings ----------
const sform = $('#settings-form');
function fillSettings(s) {
  for (const [k, v] of Object.entries(s)) if (sform.elements[k]) sform.elements[k].value = v;
  $('#cookie-warn').hidden = s.cookiesWorking !== false;
  paintFolder(s);
  if (s.hosted) {
    // On a server the folder and cookies are fixed; only an admin may change the rest.
    document.querySelectorAll('[data-local-only]').forEach((el) => (el.hidden = true));
    const locked = !s.canEdit;
    for (const el of sform.elements) el.disabled = locked;
    $('#settings-locked').hidden = !locked;
    $('.settings .actions').hidden = locked;
    const L = s.limits;
    $('#limits').innerHTML = [
      `${L.perUserConcurrent} downloads at a time, ${L.downloadsPerHour} per hour`,
      `Videos up to ${L.maxDurationMin} minutes and ${esc(L.maxFilesize)}`,
      `Files are deleted ${L.retentionHours} hours after they finish`,
      `${L.userDiskGB} GB of storage`,
    ].map((t) => `<li>${t}</li>`).join('');
  }
}
// The folder is saved as soon as it is picked; other unsaved changes on this form stay as they are.
const fmsg = $('#folder-msg');
function paintFolder(s) {
  if (!s.folder) return;
  $('#folder-path').textContent = s.folder;
  $('#folder-places').innerHTML = s.places.map((p) =>
    `<button type="button" class="ghost" data-dir="${esc(p.path)}" aria-pressed="${p.path === s.downloadDir}">${esc(p.name)}</button>`).join('');
}
async function changeFolder(request, waiting = '') {
  const btns = document.querySelectorAll('.folder button');
  btns.forEach((b) => (b.disabled = true));
  fmsg.className = '';
  fmsg.textContent = waiting;
  try {
    const s = await request();
    state.settings = s;
    paintFolder(s);
    fmsg.textContent = s.chosen === false ? '' : 'Saved. New videos go here.';
  } catch (err) {
    fmsg.className = 'warn';
    fmsg.textContent = err.message;
  }
  document.querySelectorAll('.folder button').forEach((b) => (b.disabled = false));
}
const useFolder = (downloadDir) => changeFolder(() => api('/api/settings', { method: 'PUT', body: { downloadDir } }));
$('#folder-choose').addEventListener('click', () => {
  if (state.settings.canBrowse) return changeFolder(() => api('/api/folder/choose', { method: 'POST' }), 'Pick a folder in the window that just opened.');
  const dir = prompt('Full path of the folder', state.settings.downloadDir);
  if (dir) useFolder(dir);
});
$('#folder-places').addEventListener('click', (e) => {
  const b = e.target.closest('[data-dir]');
  if (b) useFolder(b.dataset.dir);
});

sform.addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = Object.fromEntries(new FormData(sform));
  state.settings = await api('/api/settings', { method: 'PUT', body: f });
  fillSettings(state.settings);
  $('#saved').hidden = false;
  setTimeout(() => ($('#saved').hidden = true), 2000);
});
$('#bm').href = `javascript:void(open('${location.origin}/?url='+encodeURIComponent(location.href),'siphon'))`;
$('#bm').addEventListener('click', (e) => e.preventDefault());

// ---------- boot ----------
// ---------- account (hosted mode) ----------
$('#new-token').addEventListener('click', async () => {
  if (!confirm('Make a new extension token? The old one stops working.')) return;
  const { token } = await api('/api/token', { method: 'POST' });
  const out = $('#token-out');
  out.textContent = token;
  out.hidden = false;
  out.title = 'Copy this into the extension popup now. It is shown only once.';
  navigator.clipboard?.writeText(token).catch(() => {});
});
$('#logout').addEventListener('click', async () => {
  await api('/api/logout', { method: 'POST' });
  location.href = '/login';
});

async function boot() {
  const me = await api('/api/me');
  state.hosted = me.hosted;
  if (me.hosted) {
    if (!me.user) { location.href = '/login'; return; }
    $('#account').hidden = false;
    $('#me-name').textContent = me.user.username;
    $('#brand-sub').innerHTML = `Download manager<br><span>private instance · ${esc(me.user.username)}</span>`;
  }
  const [settings, downloads] = await Promise.all([api('/api/settings'), api('/api/downloads')]);
  state.settings = settings;
  fillSettings(settings);
  downloads.reverse().forEach(upsert);
  refreshCounts();

  const es = new EventSource('/api/events');
  es.addEventListener('update', (e) => upsert(JSON.parse(e.data)));
  es.addEventListener('remove', (e) => drop(JSON.parse(e.data).id));

  // bookmarklet hand-off: /?url=…
  const incoming = new URLSearchParams(location.search).get('url');
  if (incoming) {
    history.replaceState(null, '', '/');
    $('#url').value = incoming;
    $('#probe-form').requestSubmit();
  }
}
boot();
