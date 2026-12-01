import { useEffect, useRef } from 'react'
import './Mouvement.css'

/*
 * Curseur personnalisé + défilement fluide, pour tout le site.
 * - Le point suit la souris exactement ; l'anneau le rattrape en douceur.
 * - Sur un lien ou un bouton, l'anneau grossit ; dans un champ de texte, on rend le curseur normal.
 * - Pendant le défilement, l'anneau s'étire dans le sens du mouvement.
 * - La molette fait glisser la page avec un peu d'inertie au lieu d'avancer par crans.
 * Rien de tout ça sur écran tactile ni si le visiteur a demandé moins d'animations.
 */
const SOURIS = '(hover: hover) and (pointer: fine)'
const LISSAGE_ANNEAU = 0.18
const LISSAGE_PAGE = 0.11

/** Vrai si l'élément (ou un parent) défile lui-même dans ce sens : on lui laisse la molette. */
function zoneQuiDefile(el, dy) {
  for (let n = el; n && n !== document.body && n !== document.documentElement; n = n.parentElement) {
    const st = getComputedStyle(n)
    if (/(auto|scroll)/.test(st.overflowY) && n.scrollHeight > n.clientHeight + 1) {
      const enHaut = n.scrollTop <= 0
      const enBas = n.scrollTop + n.clientHeight >= n.scrollHeight - 1
      if ((dy < 0 && !enHaut) || (dy > 0 && !enBas)) return true
    }
    if (n.tagName === 'TEXTAREA' || n.tagName === 'SELECT') return true
  }
  return false
}

export default function Mouvement() {
  const point = useRef(null)
  const anneau = useRef(null)

  useEffect(() => {
    if (!window.matchMedia(SOURIS).matches || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined
    document.documentElement.classList.add('curseur-perso')

    const souris = { x: -100, y: -100 }
    const rond = { x: -100, y: -100 }
    const page = { cible: window.scrollY, anime: false }
    let vitesse = 0 // vitesse de défilement lissée, en px par image
    let dernierY = window.scrollY
    let raf = 0

    const pt = point.current
    const an = anneau.current

    const bouge = (e) => {
      souris.x = e.clientX; souris.y = e.clientY
      pt.classList.add('visible'); an.classList.add('visible')
      const cible = e.target instanceof Element ? e.target : null
      const champ = cible?.closest('input, textarea, select, [contenteditable="true"]')
      // sur une mascotte (data-curseur-discret), l'anneau reste fin : un disque plein inverserait ses couleurs
      const discret = cible?.closest('[data-curseur-discret]')
      const cliquable = !champ && !discret && cible?.closest('a, button, summary, label, [role="button"], [role="tab"], .dp-jour')
      an.classList.toggle('lien', Boolean(cliquable))
      an.classList.toggle('texte', Boolean(champ))
      pt.classList.toggle('texte', Boolean(champ))
    }
    const sort = () => { pt.classList.remove('visible'); an.classList.remove('visible') }
    const appuie = () => an.classList.add('presse')
    const lache = () => an.classList.remove('presse')

    const molette = (e) => {
      if (e.ctrlKey || e.defaultPrevented) return // zoom du navigateur
      const dy = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaMode === 2 ? e.deltaY * window.innerHeight : e.deltaY
      if (Math.abs(e.deltaX) > Math.abs(dy)) return // défilement horizontal : on n'y touche pas
      if (zoneQuiDefile(e.target, dy)) return
      e.preventDefault()
      const max = document.documentElement.scrollHeight - window.innerHeight
      if (!page.anime) page.cible = window.scrollY
      page.cible = Math.max(0, Math.min(max, page.cible + dy))
      page.anime = true
    }
    // si quelqu'un d'autre fait défiler (clavier, barre de défilement, changement de page), on suit
    const defile = () => { if (!page.anime) page.cible = window.scrollY }

    const boucle = () => {
      raf = window.requestAnimationFrame(boucle)
      if (page.anime) {
        const y = window.scrollY + (page.cible - window.scrollY) * LISSAGE_PAGE
        if (Math.abs(page.cible - y) < 0.5) { window.scrollTo(0, page.cible); page.anime = false } else window.scrollTo(0, y)
      }
      const dy = window.scrollY - dernierY
      dernierY = window.scrollY
      vitesse += (dy - vitesse) * 0.2

      rond.x += (souris.x - rond.x) * LISSAGE_ANNEAU
      rond.y += (souris.y - rond.y) * LISSAGE_ANNEAU
      const etire = Math.min(0.6, Math.abs(vitesse) / 60)
      pt.style.transform = `translate3d(${souris.x}px, ${souris.y}px, 0)`
      an.style.transform = `translate3d(${rond.x}px, ${rond.y}px, 0) scale(${1 - etire * 0.35}, ${1 + etire})`
    }

    window.addEventListener('mousemove', bouge, { passive: true })
    document.addEventListener('mouseleave', sort)
    window.addEventListener('mousedown', appuie)
    window.addEventListener('mouseup', lache)
    window.addEventListener('wheel', molette, { passive: false })
    window.addEventListener('scroll', defile, { passive: true })
    raf = window.requestAnimationFrame(boucle)
    return () => {
      document.documentElement.classList.remove('curseur-perso')
      window.cancelAnimationFrame(raf)
      window.removeEventListener('mousemove', bouge)
      document.removeEventListener('mouseleave', sort)
      window.removeEventListener('mousedown', appuie)
      window.removeEventListener('mouseup', lache)
      window.removeEventListener('wheel', molette)
      window.removeEventListener('scroll', defile)
    }
  }, [])

  return (
    <>
      <div className="curseur-anneau" ref={anneau} aria-hidden="true"><span /></div>
      <div className="curseur-point" ref={point} aria-hidden="true"><span /></div>
    </>
  )
}
