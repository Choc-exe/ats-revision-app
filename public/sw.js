/*
 * Lecture hors ligne.
 * - Pages et données : réseau d'abord, copie enregistrée si le réseau manque.
 * - Fichiers de style, de code et polices : leur nom change à chaque version, la copie suffit.
 */
// Changer de numéro efface les anciennes copies de tous les appareils.
const PAGES = "ats-pages-v2";
const ASSETS = "ats-fichiers-v2";
/** Moteurs téléchargés d'ailleurs (Python, écriture de la voix) : leur adresse contient leur version, la copie suffit. */
const ENGINES = ["https://cdn.jsdelivr.net/pyodide/", "https://cdn.jsdelivr.net/npm/onnxruntime-web@"];

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (name.startsWith("ats-") && ![PAGES, ASSETS].includes(name)) await caches.delete(name);
      }
      await self.clients.claim();
    })()
  );
});

async function assetFirst(request) {
  const saved = await caches.match(request);
  if (saved) return saved;
  const response = await fetch(request);
  if (response.ok) (await caches.open(ASSETS)).put(request, response.clone());
  return response;
}

/** Enregistre un fichier et, pour une feuille de style, les polices qu'elle utilise. */
async function saveFile(path) {
  try {
    const response = await assetFirst(new Request(path));
    if (!path.endsWith(".css")) return;
    const fonts = (await response.clone().text()).match(/[^("']+\.woff2/g) ?? [];
    await Promise.all(
      [...new Set(fonts)].map((font) =>
        assetFirst(new Request(new URL(font, new URL(path, self.location.origin)).href))
      )
    );
  } catch {
    // Un fichier manquant n'empêche pas d'enregistrer les autres.
  }
}

/** Enregistre un schéma avec les pages : le réseau reste prioritaire si l'image change. */
async function saveImage(cache, path) {
  try {
    const response = await fetch(path);
    if (response.ok) await cache.put(`${self.location.origin}${path}`, response);
  } catch {
    // Un schéma manquant n'empêche pas d'enregistrer la page.
  }
}

async function networkFirst(request) {
  const url = new URL(request.url);
  // Une navigation interne demande la page sous une forme allégée (RSC) : on la range à part.
  const isRsc = request.headers.get("RSC") === "1" || url.searchParams.has("_rsc");
  const key = `${url.origin}${url.pathname}${isRsc ? "?rsc" : ""}`;
  const cache = await caches.open(PAGES);
  try {
    const response = await fetch(request);
    if (response.ok && !response.redirected) cache.put(key, response.clone());
    return response;
  } catch (error) {
    const saved = await cache.match(key);
    if (saved) return saved;
    if (request.mode === "navigate") {
      return new Response(
        '<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Hors ligne</title><body style="font-family:sans-serif;padding:2rem"><h1>Pas de connexion</h1><p>Cette page n\'a pas encore été enregistrée sur cet appareil.</p><p><a href="/">Retour à l\'accueil</a></p></body></html>',
        { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } }
      );
    }
    throw error;
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET") return;
  if (ENGINES.some((engine) => url.href.startsWith(engine))) event.respondWith(assetFirst(request));
  else if (url.origin !== self.location.origin) return;
  // La progression d'un compte ne doit jamais être gardée dans le cache des pages.
  else if (url.pathname.startsWith("/api/compte")) return;
  else if (url.pathname.startsWith("/_next/static/")) event.respondWith(assetFirst(request));
  else event.respondWith(networkFirst(request));
});

/** Bouton « Télécharger le site » : enregistre toutes les pages reçues en message. */
self.addEventListener("message", (event) => {
  if (event.data?.type !== "download") return;
  event.waitUntil(
    (async () => {
      const cache = await caches.open(PAGES);
      const urls = event.data.urls;
      let done = 0;
      let failed = 0;
      const save = async (path) => {
        try {
          const page = await fetch(path);
          if (!page.ok) throw new Error(String(page.status));
          await cache.put(`${self.location.origin}${path}`, page.clone());
          const html = await page.text();
          const files = new Set(html.match(/\/_next\/static\/[^"'\\ )]+/g) ?? []);
          const images = new Set(html.match(/\/images\/[^"'\\ )?&]+\.(?:svg|png|jpe?g|webp)/g) ?? []);
          await Promise.all([...[...files].map(saveFile), ...[...images].map((image) => saveImage(cache, image))]);
        } catch {
          failed++;
        }
        done++;
        event.source?.postMessage({ type: "download", done, failed, total: urls.length });
      };
      const queue = [...urls];
      await Promise.all(
        Array.from({ length: 4 }, async () => {
          while (queue.length) await save(queue.shift());
        })
      );
    })()
  );
});
