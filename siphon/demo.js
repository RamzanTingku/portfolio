// Siphon's real screens over a pretend server: nothing is fetched or downloaded. Everything lives in this page.
(() => {
  const MB = 1048576, rows = new Map(), listeners = {};
  let next = 1, on = false;
  const settings = { downloadDir: '~/Movies/Siphon', folder: '~/Movies/Siphon', canBrowse: true, places: [['Movies', '~/Movies/Siphon'], ['Downloads', '~/Downloads'], ['Desktop', '~/Desktop']].map(([name, path]) => ({ name, path })), maxConcurrent: 2, fragments: 8, rateLimit: '', defaultQuality: '1080', cookiesFromBrowser: '', cookiesWorking: true };
  const art = (a, b) => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 90"><rect width="160" height="90" fill="${a}"/><circle cx="116" cy="38" r="24" fill="${b}"/><path d="M0 90 50 44l34 28 22-16 54 34z" fill="#111"/></svg>`);
  const video = (title, uploader, duration, size, a, b) => ({ title, uploader, duration, size, thumbnail: art(a, b) });
  const samples = [
    video('Garden birds, first light', 'Sample channel', 312, 96, '#b9d7c2', '#ff7a45'),
    video('Lecture 3: Shadows', 'Sample course', 1860, 410, '#d9d2f0', '#ffd24a'),
    video('Harbour timelapse', 'Sample channel', 95, 38, '#9cc4e4', '#fff3d6'),
    video('Lecture 4: Light and colour', 'Sample course', 2040, 460, '#f2c9b0', '#e8452c'),
  ];
  const send = (type, d) => (listeners[type] || []).forEach((f) => f({ data: JSON.stringify(d) }));
  const save = (d) => { rows.set(d.id, d); send('update', d); };
  const add = (v, quality, more = {}) => save({
    id: next++, url: v.url || 'https://example.com/sample', extractor: 'Sample', title: v.title, uploader: v.uploader, duration: v.duration,
    thumbnail: v.thumbnail, quality, status: 'queued', progress: 0, downloaded: 0, total: (v.size || 120) * MB, frag_count: 64, frag_index: 0, ...more });
  const done = (d) => save({ ...d, status: 'done', progress: 100, downloaded: d.total, speed: 0, eta: null, frag_index: 64, finished_at: new Date().toISOString().slice(0, 16).replace('T', ' ') });

  setInterval(() => {
    const all = [...rows.values()];
    let busy = all.filter((d) => d.status === 'downloading').length;
    for (const d of all) if (d.status === 'queued' && busy < settings.maxConcurrent) { d.status = 'downloading'; busy++; }
    for (const d of all) {
      if (d.status === 'processing') { done(d); continue; }
      if (d.status !== 'downloading') continue;
      const speed = (7 + Math.random() * 5) * MB, downloaded = Math.min(d.total, d.downloaded + speed / 2), progress = (downloaded / d.total) * 100;
      save({ ...d, downloaded, progress, speed, eta: (d.total - downloaded) / speed, frag_index: Math.round(progress * 0.64), status: progress >= 100 ? 'processing' : 'downloading' });
    }
  }, 500);

  function answer(path, method, body) {
    const [, , what, id, action] = path.split('/');
    if (what === 'me') return { hosted: false };
    if (what === 'settings') {
      if (method === 'PUT') { Object.assign(settings, body); settings.maxConcurrent = +settings.maxConcurrent || 2; settings.folder = settings.downloadDir; }
      return settings;
    }
    if (what === 'probe') {
      const yt = /(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|live\/|embed\/))([\w-]{11})/.exec(body.url);
      const v = { ...samples[next % samples.length], ...(yt && { title: 'Your YouTube video', uploader: 'YouTube', thumbnail: `https://i.ytimg.com/vi/${yt[1]}/hqdefault.jpg` }) };
      const q = (id, label, part) => ({ id, label, size: v.size * part * MB });
      return { kind: 'video', url: body.url, extractor: 'Sample', ...v, qualities: [q('best', 'Best', 1.6), q('1080', '1080p', 1), q('720', '720p', 0.6), q('audio', 'MP3', 0.08)] };
    }
    if (what === 'folder' && id === 'choose') { alert('This is a demo. On your computer, your Mac\'s own folder window opens here.'); return { ...settings, chosen: false }; }
    if (what === 'folder') throw new Error('This is a demo, so there is no real folder. On your computer, this opens the folder with your videos.');
    if (what === 'downloads') {
      const d = rows.get(+id);
      if (!id && method === 'POST') { body.items.forEach((v) => add(v, v.quality)); return {}; }
      if (!id) return [...rows.values()].reverse();
      if (method === 'DELETE') { rows.delete(+id); send('remove', { id: +id }); }
      else if (action === 'pause') save({ ...d, status: 'paused', speed: 0, eta: null });
      else if (action === 'resume') save({ ...d, status: 'queued' });
      else if (action === 'cancel') save({ ...d, status: 'cancelled', speed: 0, progress: 0, downloaded: 0, frag_index: 0 });
      else if (action === 'reveal') throw new Error('This is a demo, so there is no real file. On your computer, this shows the video in its folder.');
    }
    return {};
  }
  window.fetch = async (path, o = {}) => {
    await new Promise((r) => setTimeout(r, path === '/api/probe' ? 700 : 60));
    try { return Response.json(answer(path, o.method || 'GET', o.body ? JSON.parse(o.body) : {})); }
    catch (e) { return Response.json({ error: e.message }, { status: 400 }); }
  };
  window.EventSource = class { addEventListener(t, f) { (listeners[t] ||= []).push(f); } };

  // The samples have no page of their own to open.
  document.addEventListener('click', (e) => {
    if (!e.target.closest?.('a[href^="https://example.com"]')) return;
    e.preventDefault();
    alert('This is a sample. With a real link, this opens the video\'s page.');
  });

  document.getElementById('demo-btn').addEventListener('click', () => {
    if (!on) {
      on = true;
      const [a, b, c, d] = samples;
      add(c, '1080', { status: 'done', progress: 100, downloaded: c.size * MB, frag_index: 64, finished_at: 'earlier today' });
      add(a, 'audio', { status: 'paused', progress: 42, downloaded: a.size * 0.42 * MB, frag_index: 27 });
      add(b, '1080', { status: 'downloading', progress: 31, downloaded: b.size * 0.31 * MB, frag_index: 20 });
      add(d, '720', { status: 'downloading', progress: 8, downloaded: d.size * 0.08 * MB, frag_index: 5 });
      add(a, '1080');
    }
    document.getElementById('demo-text').textContent = 'This is a demo with sample downloads; nothing is really downloaded. Pause or resume one, or add another from the box below.';
    document.getElementById('demo-btn').hidden = true;
    document.getElementById('url').value = 'https://example.com/sample-video';
  });
})();
