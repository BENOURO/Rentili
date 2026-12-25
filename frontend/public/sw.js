/*
  Service worker de RENTILI : l'application s'installe et les pages déjà vues restent consultables hors connexion.
  - pages : réseau d'abord, sinon la coquille de l'application en cache ;
  - catalogue public (objets, catégories, aperçu) : réseau d'abord, sinon la dernière version vue ;
  - images, polices, fichiers construits : servis depuis le cache et rafraîchis en arrière-plan.
  Rien de privé (profil, messages, réservations) n'est mis en cache.
*/
const VERSION = 'rentili-v3'
const COQUILLE = `${VERSION}-coquille`
const DONNEES = `${VERSION}-donnees`
const FICHIERS = `${VERSION}-fichiers`

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(COQUILLE).then((c) => c.addAll(['/', '/manifest.webmanifest', '/icones/icone-192.png'])).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((cles) => Promise.all(cles.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()))
})

const reseauDabord = async (req, nomCache, secours) => {
  try {
    const rep = await fetch(req)
    if (rep.ok) (await caches.open(nomCache)).put(req, rep.clone())
    return rep
  } catch {
    return (await caches.match(req)) || (secours ? caches.match(secours) : Response.error())
  }
}

const cacheDabord = async (req) => {
  const cache = await caches.open(FICHIERS)
  const deja = await cache.match(req)
  const frais = fetch(req).then((rep) => { if (rep.ok) cache.put(req, rep.clone()); return rep }).catch(() => deja)
  return deja || frais
}

const PUBLIC_API = /^\/api\/reservations\/annonces\/(\?.*)?$|^\/api\/reservations\/annonces\/(\d+|categories|apercu)\/(\?.*)?$/

self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== location.origin) {
    if (url.hostname.endsWith('fonts.gstatic.com') || url.hostname.endsWith('fonts.googleapis.com')) e.respondWith(cacheDabord(req))
    return
  }
  if (req.mode === 'navigate') { e.respondWith(reseauDabord(req, COQUILLE, '/')); return }
  if (url.pathname.startsWith('/api/')) {
    if (PUBLIC_API.test(url.pathname + url.search) && !req.headers.get('Authorization')) e.respondWith(reseauDabord(req, DONNEES))
    return // le reste de l'API (privé) n'est jamais mis en cache
  }
  // en développement (npm run dev), les fichiers sources /src, /@vite… ne passent jamais par le cache
  if (/^\/(src|@|node_modules)/.test(url.pathname)) return
  // des photos envoyées par les membres, seules celles du catalogue sont publiques (pas les états des lieux, ni les visages)
  if (url.pathname.startsWith('/media/') && !url.pathname.startsWith('/media/annonces/')) return
  if (/^\/(assets|objets|icones|media)\//.test(url.pathname) || /\.(png|jpe?g|webp|svg|woff2?|glb)$/.test(url.pathname)) {
    e.respondWith(cacheDabord(req))
  }
})
