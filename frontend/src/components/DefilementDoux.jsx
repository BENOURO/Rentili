import { useEffect } from 'react'

/*
  Défilement à la molette avec un peu d'élan, au lieu d'avancer par crans.
  Rien sur écran tactile (le téléphone le fait déjà), ni si le visiteur a demandé moins d'animations.
*/
const SOURIS = '(hover: hover) and (pointer: fine)'
const LISSAGE = 0.13

/** Vrai si l'élément (ou un parent) défile lui-même dans ce sens : on lui laisse la molette. */
function zoneQuiDefile(el, dy) {
  for (let n = el; n && n !== document.body && n !== document.documentElement; n = n.parentElement) {
    if (n.tagName === 'TEXTAREA' || n.tagName === 'SELECT') return true
    if (!/(auto|scroll)/.test(getComputedStyle(n).overflowY) || n.scrollHeight <= n.clientHeight + 1) continue
    if ((dy < 0 && n.scrollTop > 0) || (dy > 0 && n.scrollTop + n.clientHeight < n.scrollHeight - 1)) return true
  }
  return false
}

export default function DefilementDoux() {
  useEffect(() => {
    if (!window.matchMedia(SOURIS).matches || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined
    let cible = window.scrollY, raf = 0
    const boucle = () => {
      const y = window.scrollY + (cible - window.scrollY) * LISSAGE
      if (Math.abs(cible - y) < 0.6) { window.scrollTo(0, cible); raf = 0; return }
      window.scrollTo(0, y)
      raf = window.requestAnimationFrame(boucle)
    }
    const molette = (e) => {
      if (e.ctrlKey || e.defaultPrevented) return // zoom du navigateur
      const dy = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaMode === 2 ? e.deltaY * window.innerHeight : e.deltaY
      if (Math.abs(e.deltaX) > Math.abs(dy) || zoneQuiDefile(e.target, dy)) return
      e.preventDefault()
      if (!raf) cible = window.scrollY
      cible = Math.max(0, Math.min(document.documentElement.scrollHeight - window.innerHeight, cible + dy))
      if (!raf) raf = window.requestAnimationFrame(boucle)
    }
    // un clic, le clavier ou la barre de défilement reprennent la main
    const lacher = () => { window.cancelAnimationFrame(raf); raf = 0 }
    window.addEventListener('wheel', molette, { passive: false })
    window.addEventListener('pointerdown', lacher, { passive: true })
    window.addEventListener('keydown', lacher)
    return () => { lacher(); window.removeEventListener('wheel', molette); window.removeEventListener('pointerdown', lacher); window.removeEventListener('keydown', lacher) }
  }, [])
  return null
}
