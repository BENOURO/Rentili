/*
  L'arrivée après la connexion, en trois temps :
  1. la « porte » : un cercle terracotta s'ouvre depuis Cloudee, la clé RENTILI tourne, la page change derrière ;
  2. le bandeau de bienvenue (composant Bienvenue.jsx ; fichier nommé « arrivee » pour ne pas se confondre avec lui sous Windows) : « Bonsoir Yasmine » + ce qui attend, chiffres qui défilent ;
  3. Zven arrive avec une phrase utile (Assistant.jsx).
  Le bandeau et Zven ne se montrent qu'une fois par connexion (drapeaux dans sessionStorage).
*/
import { api } from '../api/client'
import { jouerSerrure } from './son'

const CLES = { bandeau: 'rentili-bienvenue-bandeau', zven: 'rentili-bienvenue-zven' }
const EVT = 'rentili-bienvenue'
let resume = null

/** À appeler juste après une connexion ou une inscription réussie. `origine` : 'connexion' | 'inscription'. */
export function annoncerBienvenue(origine = 'connexion') {
  try {
    sessionStorage.setItem(CLES.bandeau, origine)
    sessionStorage.setItem(CLES.zven, origine)
  } catch { /* navigation privée : pas de bienvenue, rien de grave */ }
  resume = null
  window.dispatchEvent(new Event(EVT))
}

export function bienvenueEnAttente(qui) {
  try { return sessionStorage.getItem(CLES[qui]) } catch { return null }
}
export function bienvenueVue(qui) {
  try { sessionStorage.removeItem(CLES[qui]) } catch { /* ignoré */ }
}
export const EVT_BIENVENUE = EVT

/** Résumé du serveur, chargé une seule fois pour le bandeau et pour Zven. */
export function chargerResume() {
  if (!resume) resume = api('/users/me/resume/').catch((e) => { resume = null; throw e })
  return resume
}

/** Salutation selon l'heure de l'ordinateur. */
export function salutation() {
  const h = new Date().getHours()
  if (h < 5) return 'Bonne nuit'
  if (h < 12) return 'Bonjour'
  if (h < 18) return 'Bon après-midi'
  return 'Bonsoir'
}

const reduit = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const CLE_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <circle cx="8" cy="15" r="4"/><path d="M10.8 12.2 20 3M17 6l3 3M14.5 8.5l2 2"/></svg>`

/**
 * La porte : un cercle terracotta grandit depuis (x, y) jusqu'à couvrir l'écran, la clé tourne d'un quart de tour
 * (comme dans une serrure), puis `ensuite()` change de page et la porte s'ouvre en s'effaçant.
 * Sans animation si l'utilisateur a demandé moins de mouvement.
 */
export function passerLaPorte(x, y, ensuite, { initiales = '' } = {}) {
  if (reduit() || !document.body.animate) { ensuite(); return }
  const porte = document.createElement('div')
  porte.className = 'porte-rentili'
  porte.innerHTML = `<span class="porte-cle">${CLE_SVG}</span>`
  document.body.appendChild(porte)
  const rayon = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
  const ouverture = porte.animate(
    [{ clipPath: `circle(0px at ${x}px ${y}px)` }, { clipPath: `circle(${rayon}px at ${x}px ${y}px)` }],
    { duration: 520, easing: 'cubic-bezier(0.65, 0, 0.35, 1)', fill: 'forwards' },
  )
  const cle = porte.firstElementChild
  cle.animate([{ transform: 'scale(.6) rotate(-90deg)', opacity: 0 }, { transform: 'scale(1) rotate(-90deg)', opacity: 1, offset: 0.45 },
    { transform: 'scale(1) rotate(0deg)', opacity: 1 }], { duration: 820, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)', fill: 'forwards' })
  window.setTimeout(jouerSerrure, 430) // la clé tourne : clic de serrure
  ouverture.finished.then(() => window.setTimeout(() => {
    ensuite()
    // la nouvelle page est dessinée derrière : la porte s'efface en s'agrandissant
    requestAnimationFrame(() => {
      const fin = porte.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(1.08)' }],
        { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' })
      fin.finished.then(() => porte.remove())
      if (initiales) window.setTimeout(() => envolerInitiales(initiales), 260)
    })
  }, 330))
}

/** Les initiales partent du centre de l'écran et se posent sur l'avatar du menu : « ton compte est ici ». */
function envolerInitiales(initiales) {
  const cible = [...document.querySelectorAll('.menu-trigger .avatar, .menu-trigger')].find((e) => e.offsetParent !== null)
  if (!cible) return
  const r = cible.getBoundingClientRect()
  const bulle = document.createElement('span')
  bulle.className = 'envol-initiales'
  bulle.textContent = initiales
  bulle.setAttribute('aria-hidden', 'true')
  document.body.appendChild(bulle)
  const dx = r.left + r.width / 2 - innerWidth / 2
  const dy = r.top + r.height / 2 - innerHeight / 2
  const vol = bulle.animate([
    { transform: 'translate(-50%, -50%) scale(2.2)', opacity: 0 },
    { transform: 'translate(-50%, -50%) scale(2.2)', opacity: 1, offset: 0.18 },
    { transform: `translate(calc(-50% + ${dx * 0.55}px), calc(-50% + ${dy * 0.55 - 60}px)) scale(1.4)`, opacity: 1, offset: 0.6 },
    { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(1)`, opacity: 1 },
  ], { duration: 900, easing: 'cubic-bezier(0.45, 0, 0.2, 1)', fill: 'forwards' })
  vol.finished.then(() => {
    bulle.remove()
    cible.classList.add('avatar-arrive')
    window.setTimeout(() => cible.classList.remove('avatar-arrive'), 700)
  })
}
