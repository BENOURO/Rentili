/*
  Petits sons de RENTILI, synthétisés en direct (Web Audio) : aucun fichier, aucun droit d'auteur.
  Activés par défaut, très doux, coupables d'un clic (choix gardé dans localStorage).
  Les navigateurs n'autorisent le son qu'après un premier clic ou une touche sur la page :
  avant ça, le survol reste silencieux, c'est normal.
*/
import { useSyncExternalStore } from 'react'

const CLE = 'rentili-son'
const EVT = 'rentili-son'
let ctx = null

const lire = () => { try { return localStorage.getItem(CLE) !== 'off' } catch { return true } }
export const sonActif = lire

export function basculerSon() {
  const suivant = !lire()
  try { localStorage.setItem(CLE, suivant ? 'on' : 'off') } catch { /* ignoré */ }
  window.dispatchEvent(new Event(EVT))
  if (suivant) { reveiller(); jouerCarillon() } // on entend tout de suite à quoi ça ressemble
}

export const useSon = () => useSyncExternalStore(
  (rappel) => { window.addEventListener(EVT, rappel); return () => window.removeEventListener(EVT, rappel) },
  lire, () => true,
)

function reveiller() {
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)()
    if (ctx.state === 'suspended') ctx.resume()
  } catch { ctx = null }
}
// le premier geste de l'utilisateur débloque l'audio pour toute la visite
if (typeof window !== 'undefined') {
  const debloquer = () => { if (lire()) reveiller() }
  window.addEventListener('pointerdown', debloquer, { once: true, passive: true })
  window.addEventListener('keydown', debloquer, { once: true })
}

// une note : sinusoïde + une harmonique légère, attaque rapide, extinction douce
function note(freq, debut, duree, volume) {
  const t = ctx.currentTime + debut
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0, t)
  gain.gain.linearRampToValueAtTime(volume, t + 0.008)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duree)
  gain.connect(ctx.destination)
  ;[[1, 1], [2.76, 0.18]].forEach(([mult, part]) => { // l'harmonique 2,76 donne un timbre de petite cloche
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = 'sine'
    o.frequency.setValueAtTime(freq * mult, t)
    g.gain.value = part
    o.connect(g); g.connect(gain)
    o.start(t); o.stop(t + duree + 0.05)
  })
}

let dernier = 0
/** Carillon de clés : deux notes claires très courtes. Ignoré si coupé, bloqué, ou joué il y a moins d'1 s. */
export function jouerCarillon() {
  if (!lire() || !ctx || ctx.state !== 'running') return
  const maintenant = performance.now()
  if (maintenant - dernier < 1000) return
  dernier = maintenant
  note(1318.5, 0, 0.32, 0.05) // mi
  note(1975.5, 0.07, 0.42, 0.035) // si, un peu plus haut et plus doux
}

/** « Clic » de serrure quand la clé tourne : deux petits coups secs et graves, très doux. */
export function jouerSerrure() {
  if (!lire() || !ctx || ctx.state !== 'running') return
  ;[0, 0.09].forEach((decalage, k) => {
    const t = ctx.currentTime + decalage
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = 'triangle'
    o.frequency.setValueAtTime(k ? 220 : 330, t)
    o.frequency.exponentialRampToValueAtTime(70, t + 0.06)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.linearRampToValueAtTime(0.07, t + 0.004)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08)
    o.connect(g); g.connect(ctx.destination)
    o.start(t); o.stop(t + 0.1)
  })
}

/** Badge débloqué : trois notes qui montent (do, mi, sol), comme une petite fanfare. */
export function jouerBadge() {
  if (!lire() || !ctx || ctx.state !== 'running') return
  ;[[1046.5, 0], [1318.5, 0.09], [1568, 0.18]].forEach(([f, d]) => note(f, d, 0.45, 0.04))
}

/** Message envoyé : un « fffiou » très court, du grave à l'aigu (souffle de l'avion en papier). */
export function jouerEnvoi() {
  if (!lire() || !ctx || ctx.state !== 'running') return
  const t = ctx.currentTime
  const o = ctx.createOscillator()
  const g = ctx.createGain()
  o.type = 'sine'
  o.frequency.setValueAtTime(420, t)
  o.frequency.exponentialRampToValueAtTime(1500, t + 0.16)
  g.gain.setValueAtTime(0, t)
  g.gain.linearRampToValueAtTime(0.035, t + 0.02)
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2)
  o.connect(g); g.connect(ctx.destination)
  o.start(t); o.stop(t + 0.22)
}
