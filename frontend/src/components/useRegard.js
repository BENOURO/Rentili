import { useEffect, useRef, useState } from 'react'

// ---- le regard de la mascotte ----
// Amplitude maximale du regard (sur -1…1). La bibliothèque traduit 1 en 18° de rotation de la tête (14° en hauteur) :
// au-delà de 0.95, les yeux iraient se coller au bord du visage.
const PLAFOND = 0.95
const RESSORT = 38 // raideur du ressort qui amène le regard vers sa cible
const AMORTI = 11 // amortissement : un léger dépassement, puis il se pose (vivant, pas mécanique)
const SEUIL = 0.008 // en dessous, on ne redessine pas (évite de rendre React à chaque image pour rien)

let toile = null
/** Largeur en pixels du texte tapé dans le champ, avec sa vraie police. */
function largeurTexte(champ) {
  if (champ.type === 'password') return champ.value.length * 9
  toile = toile || document.createElement('canvas').getContext('2d')
  toile.font = getComputedStyle(champ).font
  return toile.measureText(champ.value).width
}

/** Vecteur (vers la droite, vers le haut) depuis le centre de la mascotte jusqu'à un point de l'écran, adouci et plafonné. */
function versPoint(cx, cy, x, y) {
  const dx = (x - cx) / (window.innerWidth * 0.45)
  const dy = -(y - cy) / (window.innerHeight * 0.45)
  // courbe douce : réagit vite près du visage, plafonne en douceur au loin
  let gx = Math.tanh(dx * 2.2) * PLAFOND
  let gy = Math.tanh(dy * 2.2) * PLAFOND * 0.8 // un peu moins en hauteur : le visage est plus large que haut
  const n = Math.hypot(gx, gy)
  if (n > PLAFOND) { gx *= PLAFOND / n; gy *= PLAFOND / n }
  return [gx, gy]
}

/**
 * Où regarde la mascotte, image par image :
 * - `impose` (regard fixé par la page, ex. tête détournée pendant le mot de passe) passe avant tout ;
 * - sinon, si un champ a le focus : vers ce champ, au bout du texte tapé ;
 * - sinon : vers le curseur, n'importe où sur la page.
 * Le regard suit sa cible avec un ressort amorti et de petits mouvements d'yeux au repos.
 */
export default function useRegard(scene, impose) {
  const [regard, setRegard] = useState(null)
  const imposeRef = useRef(impose)
  useEffect(() => { imposeRef.current = impose })

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined
    const souris = { x: null, y: null, depuis: performance.now() }
    const pos = [0, 0]
    const vit = [0, 0]
    const derive = [0, 0]
    let prochaineDerive = 0
    let affiche = [0, 0]
    let avant = performance.now()
    let raf = 0

    const bouge = (e) => { souris.x = e.clientX; souris.y = e.clientY; souris.depuis = performance.now() }
    window.addEventListener('pointermove', bouge, { passive: true })

    const boucle = (now) => {
      raf = window.requestAnimationFrame(boucle)
      const dt = Math.min(0.05, (now - avant) / 1000)
      avant = now
      if (imposeRef.current || !scene.current) return // la page impose le regard : la bibliothèque s'en charge

      const r = scene.current.getBoundingClientRect()
      const cx = r.left + r.width / 2
      const cy = r.top + r.height * 0.42 // les yeux, pas le centre du dessin
      const actif = document.activeElement
      let cible
      if (actif && actif.matches?.('input:not([type=hidden]), textarea, select')) {
        const c = actif.getBoundingClientRect()
        const bout = Math.min(c.width - 12, 14 + largeurTexte(actif))
        cible = versPoint(cx, cy, c.left + bout, c.top + c.height / 2)
      } else if (souris.x !== null) {
        cible = versPoint(cx, cy, souris.x, souris.y)
        // souris immobile depuis un moment : petits coups d'œil aléatoires autour du curseur
        if (now - souris.depuis > 1800 && now > prochaineDerive) {
          derive[0] = (Math.random() - 0.5) * 0.18
          derive[1] = (Math.random() - 0.5) * 0.12
          prochaineDerive = now + 900 + Math.random() * 1800
        } else if (now - souris.depuis <= 1800) { derive[0] = 0; derive[1] = 0 }
        cible = [cible[0] + derive[0], cible[1] + derive[1]]
      } else {
        cible = [0, 0]
      }

      // ressort amorti vers la cible
      for (let i = 0; i < 2; i += 1) {
        vit[i] += (RESSORT * (cible[i] - pos[i]) - AMORTI * vit[i]) * dt
        pos[i] += vit[i] * dt
      }
      const n = Math.hypot(pos[0], pos[1])
      const p = n > PLAFOND ? [pos[0] * PLAFOND / n, pos[1] * PLAFOND / n] : pos
      if (Math.abs(p[0] - affiche[0]) > SEUIL || Math.abs(p[1] - affiche[1]) > SEUIL) {
        affiche = [p[0], p[1]]
        setRegard([Number(p[0].toFixed(3)), Number(p[1].toFixed(3))])
      }
    }
    raf = window.requestAnimationFrame(boucle)
    return () => { window.cancelAnimationFrame(raf); window.removeEventListener('pointermove', bouge) }
  }, [scene])

  return impose || regard
}
