/*
  Confettis aux couleurs de RENTILI, pour les grands moments seulement :
  premier passage après l'inscription, demande de réservation envoyée, demande acceptée.
  Une toile posée au-dessus de la page, ~1,8 s, puis elle disparaît. Rien si l'utilisateur réduit les animations.
*/
const COULEURS = ['#C4552B', '#E07A50', '#4C7A39', '#FFE7A8', '#1D2433', '#F1EADD']

export function lancerConfettis({ x = window.innerWidth / 2, y = window.innerHeight / 3, nombre = 110 } = {}) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const toile = document.createElement('canvas')
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  toile.width = innerWidth * dpr; toile.height = innerHeight * dpr
  Object.assign(toile.style, { position: 'fixed', inset: '0', width: '100vw', height: '100vh', pointerEvents: 'none', zIndex: 9998 })
  toile.setAttribute('aria-hidden', 'true')
  document.body.appendChild(toile)
  const g = toile.getContext('2d')
  g.scale(dpr, dpr)
  const morceaux = Array.from({ length: nombre }, () => {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 0.95
    const vitesse = 7 + Math.random() * 9
    return {
      x, y, vx: Math.cos(angle) * vitesse, vy: Math.sin(angle) * vitesse,
      w: 6 + Math.random() * 7, h: 4 + Math.random() * 5, rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.35,
      c: COULEURS[(Math.random() * COULEURS.length) | 0], rond: Math.random() < 0.25,
    }
  })
  const debut = performance.now()
  const image = (t) => {
    const age = (t - debut) / 1000
    g.clearRect(0, 0, innerWidth, innerHeight)
    g.globalAlpha = Math.max(0, 1 - Math.max(0, age - 1.2) / 0.6)
    morceaux.forEach((m) => {
      m.vy += 0.32; m.vx *= 0.985; m.vy *= 0.985
      m.x += m.vx; m.y += m.vy; m.rot += m.vr
      g.save(); g.translate(m.x, m.y); g.rotate(m.rot); g.fillStyle = m.c
      if (m.rond) { g.beginPath(); g.arc(0, 0, m.h / 2, 0, Math.PI * 2); g.fill() } else g.fillRect(-m.w / 2, -m.h / 2, m.w, m.h * Math.abs(Math.cos(m.rot * 2)) + 1)
      g.restore()
    })
    if (age < 1.8) requestAnimationFrame(image)
    else toile.remove()
  }
  requestAnimationFrame(image)
}

/** Confettis qui partent d'un élément (le bouton qu'on vient de cliquer). */
export function confettisDepuis(el) {
  const r = el?.getBoundingClientRect?.()
  lancerConfettis(r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : {})
}
