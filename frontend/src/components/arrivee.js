/*
  L'arrivée après la connexion, en trois temps :
  1. la porte : deux grands battants cloutés se referment sur l'écran, la clé tourne dans la serrure,
     et ils s'ouvrent sur la page suivante ;
  2. le bandeau de bienvenue (composant Bienvenue.jsx ; fichier nommé « arrivee » pour ne pas se confondre avec lui sous Windows) : « Bonsoir Yasmine » + ce qui attend, chiffres qui défilent ;
  3. Zven dit ce qu'il sait faire (Assistant.jsx).
  Le bandeau et Zven ne se montrent qu'une fois par connexion (drapeaux dans sessionStorage).
*/
import { api } from '../api/client'
import { jouerGrincement, jouerSerrure } from './son'
import { tracesGrand } from './porte/clous'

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
const CLE_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="#14225c" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <circle cx="12" cy="17" r="4"/><path d="M12 13V3M12 4h4M12 7.5h3"/></svg>`

/**
 * Le passage : les deux battants arrivent des bords de l'écran et se referment, la clé tourne d'un quart de tour,
 * `ensuite()` change de page derrière, puis la porte s'ouvre vers l'intérieur et on entre.
 * Sans animation si l'utilisateur a demandé moins de mouvement.
 */
export function passerLaPorte(ensuite, { initiales = '' } = {}) {
  if (reduit() || !document.body.animate) { ensuite(); return }
  const l = innerWidth, h = innerHeight
  const { g, d, clou } = tracesGrand(l, h)
  const battant = (cote, trace) => `<div class="passage-battant ${cote}"><svg width="${l / 2}" height="${h}" viewBox="0 0 ${l / 2} ${h}">
    <path d="M${l / 6} 0V${h}M${l / 3} 0V${h}" class="passage-planches"/><path d="${trace}" class="clou" style="stroke-width:${clou}"/>
    <path d="${trace}" class="clou-reflet" style="stroke-width:${clou * 0.28}" transform="translate(${-clou * 0.16} ${-clou * 0.19})"/></svg></div>`
  const porte = document.createElement('div')
  porte.className = 'passage'
  porte.setAttribute('aria-hidden', 'true')
  porte.innerHTML = `${battant('g', g)}${battant('d', d)}<div class="passage-serrure">${CLE_SVG}</div>`
  document.body.appendChild(porte)
  const [gauche, droit, serrure] = porte.children
  const fermer = { duration: 460, easing: 'cubic-bezier(.7, 0, .84, .4)', fill: 'forwards' }
  gauche.animate([{ transform: 'translateX(-101%)' }, { transform: 'none' }], fermer)
  const ferme = droit.animate([{ transform: 'translateX(101%)' }, { transform: 'none' }], fermer)
  ferme.finished.then(() => {
    // les battants se touchent : le choc, puis la clé
    porte.animate([{ transform: 'none' }, { transform: 'scale(1.012)' }, { transform: 'none' }], { duration: 170, easing: 'ease-out' })
    serrure.animate([{ transform: 'translate(-50%, -50%) scale(.3)', opacity: 0 }, { transform: 'translate(-50%, -50%) scale(1)', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.3, 1.6, .5, 1)', fill: 'forwards' })
    serrure.firstElementChild.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(0)', offset: 0.45 }, { transform: 'rotate(90deg)' }], { duration: 640, easing: 'cubic-bezier(.4, 0, .2, 1)', fill: 'forwards' })
    window.setTimeout(jouerSerrure, 420)
    window.setTimeout(ensuite, 480) // la page change pendant que la porte est fermée
    window.setTimeout(() => {
      jouerGrincement()
      const ouvrir = { duration: 900, easing: 'cubic-bezier(.5, 0, .2, 1)', fill: 'forwards' }
      serrure.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, fill: 'forwards' })
      gauche.animate([{ transform: 'rotateY(0)' }, { transform: 'rotateY(96deg)' }], ouvrir)
      const fin = droit.animate([{ transform: 'rotateY(0)' }, { transform: 'rotateY(-96deg)' }], ouvrir)
      if (initiales) window.setTimeout(() => envolerInitiales(initiales), 420)
      fin.finished.then(() => porte.remove())
    }, 800)
  })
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
  bulle.style.background = getComputedStyle(cible).backgroundColor // la couleur de sa porte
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
