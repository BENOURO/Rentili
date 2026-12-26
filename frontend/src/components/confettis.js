/*
  Une pluie de bougainvillées (et quelques fleurs de jasmin), pour les grands moments seulement :
  premier passage après l'inscription, demande de réservation envoyée, demande acceptée, objet mis en ligne.
  Une toile posée au-dessus de la page, ~2,6 s, puis elle disparaît. Rien si l'utilisateur réduit les animations.
*/
import { noterFete } from './evenements'

const PETALES = ['#d11b6c', '#e8428a', '#f576ab', '#b8145d', '#ffffff']

/** Une bractée de bougainvillée : une feuille en papier, pincée au bout, avec sa nervure. Le blanc est une fleur de jasmin. */
function dessiner(g, m) {
  g.fillStyle = m.c
  if (m.c === '#ffffff') {
    for (let k = 0; k < 5; k++) { g.rotate((Math.PI * 2) / 5); g.beginPath(); g.ellipse(0, -m.t * 0.5, m.t * 0.2, m.t * 0.42, 0, 0, Math.PI * 2); g.fill() }
    g.fillStyle = '#ffc93c'; g.beginPath(); g.arc(0, 0, m.t * 0.14, 0, Math.PI * 2); g.fill()
    return
  }
  const t = m.t
  g.beginPath(); g.moveTo(0, -t); g.bezierCurveTo(t * 0.95, -t * 0.5, t * 0.72, t * 0.62, 0, t); g.bezierCurveTo(-t * 0.72, t * 0.62, -t * 0.95, -t * 0.5, 0, -t); g.fill()
  g.strokeStyle = 'rgba(90, 0, 50, .28)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, -t * 0.8); g.lineTo(0, t * 0.8); g.stroke()
}

export function lancerConfettis({ x = window.innerWidth / 2, y = window.innerHeight / 3, nombre = 90 } = {}) {
  noterFete()
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const toile = document.createElement('canvas')
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  toile.width = innerWidth * dpr; toile.height = innerHeight * dpr
  Object.assign(toile.style, { position: 'fixed', inset: '0', width: '100vw', height: '100vh', pointerEvents: 'none', zIndex: 9998 })
  toile.setAttribute('aria-hidden', 'true')
  document.body.appendChild(toile)
  const g = toile.getContext('2d')
  const fleurs = Array.from({ length: nombre }, () => {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 0.9
    const vitesse = 6 + Math.random() * 11
    return {
      x, y, vx: Math.cos(angle) * vitesse, vy: Math.sin(angle) * vitesse,
      t: 6 + Math.random() * 7, rot: Math.random() * 6.3, vr: (Math.random() - 0.5) * 0.16,
      phase: Math.random() * 6.3, large: 0.6 + Math.random() * 1.1, c: PETALES[(Math.random() * PETALES.length) | 0],
    }
  })
  const debut = performance.now()
  let avant = debut
  const image = (t) => {
    const age = (t - debut) / 1000
    const pas = Math.min(2.5, (t - avant) / 16.7); avant = t
    g.setTransform(dpr, 0, 0, dpr, 0, 0)
    g.clearRect(0, 0, innerWidth, innerHeight)
    g.globalAlpha = Math.max(0, 1 - Math.max(0, age - 2) / 0.6)
    fleurs.forEach((m) => {
      // un pétale freine vite, puis descend en planant de gauche à droite
      m.vy += 0.2 * pas; m.vx *= 0.955 ** pas; m.vy *= 0.94 ** pas
      m.x += (m.vx + Math.sin(age * 3.4 + m.phase) * m.large) * pas; m.y += m.vy * pas; m.rot += m.vr * pas
      g.save(); g.translate(m.x, m.y); g.rotate(m.rot); g.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(age * 2.6 + m.phase))); dessiner(g, m); g.restore()
    })
    if (age < 2.6) requestAnimationFrame(image)
    else toile.remove()
  }
  requestAnimationFrame(image)
}

/** La pluie part d'un élément (le bouton qu'on vient de cliquer). */
export function confettisDepuis(el) {
  const r = el?.getBoundingClientRect?.()
  lancerConfettis(r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : {})
}
