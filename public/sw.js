// Peer 2 Peer service worker. It does one job: when another app shares files or text with the
// installed app, it hands them to the page in this same browser. Nothing is cached or stored, and
// the shared files never go to the server: the page sends them browser to browser as usual.
let held = null, release = () => {};

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'POST' || u.origin !== location.origin || u.pathname !== '/share') return; // everything else goes to the network untouched
  // stay alive, holding the share in memory, until the page asks for it (or a minute passes)
  e.waitUntil(new Promise((r) => { release = r; setTimeout(r, 60000); }));
  e.respondWith((async () => {
    try {
      const fd = await e.request.formData();
      const files = fd.getAll('files').filter((f) => typeof f === 'object' && (f.size || f.type));
      const pick = (k) => String(fd.get(k) || '').trim();
      const title = pick('title'), url = pick('url');
      let text = pick('text');
      if (url && !text.includes(url)) text = text ? text + '\n' + url : url;
      held = { files, text: text || title };
    } catch {
      held = { files: [], text: '' };
    }
    return Response.redirect(new URL('/?share=1', location.origin).href, 303);
  })());
});

self.addEventListener('message', (e) => {
  if (e.data !== 'share?' || !e.source) return;
  e.source.postMessage({ t: 'share', files: held ? held.files : [], text: held ? held.text : '' });
  held = null;
  release();
});
