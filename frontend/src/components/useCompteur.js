import { useEffect, useRef, useState } from 'react'

const calme = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** Un nombre qui va de sa valeur actuelle (0 au début) à `cible` en `duree` ms, en ralentissant à la fin. Instantané si l'utilisateur limite les animations. */
export default function useCompteur(cible, duree = 1100, delai = 0) {
  const [valeur, setValeur] = useState(0)
  const actuel = useRef(0)
  useEffect(() => {
    if (cible == null) return undefined
    const poser = (v) => { actuel.current = v; setValeur(v) }
    if (calme()) { const id = requestAnimationFrame(() => poser(cible)); return () => cancelAnimationFrame(id) }
    let id = 0
    let debut = 0
    const depart = actuel.current
    const pas = (t) => {
      if (!debut) debut = t + delai
      const p = Math.min(1, Math.max(0, (t - debut) / duree))
      poser(depart + (cible - depart) * (1 - (1 - p) ** 3))
      if (p < 1) id = requestAnimationFrame(pas)
    }
    id = requestAnimationFrame(pas)
    return () => cancelAnimationFrame(id)
  }, [cible, duree, delai])
  return valeur
}
