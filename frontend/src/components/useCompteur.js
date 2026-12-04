import { useEffect, useState } from 'react'

const calme = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** Un nombre qui monte de 0 à `cible` en `duree` ms (ralentit à la fin). Instantané si l'utilisateur limite les animations. */
export default function useCompteur(cible, duree = 1100, delai = 0) {
  const [valeur, setValeur] = useState(0)
  useEffect(() => {
    if (cible == null) return undefined
    if (calme()) { const id = requestAnimationFrame(() => setValeur(cible)); return () => cancelAnimationFrame(id) }
    let id = 0
    let debut = 0
    const pas = (t) => {
      if (!debut) debut = t + delai
      const p = Math.min(1, Math.max(0, (t - debut) / duree))
      setValeur(cible * (1 - (1 - p) ** 3))
      if (p < 1) id = requestAnimationFrame(pas)
    }
    id = requestAnimationFrame(pas)
    return () => cancelAnimationFrame(id)
  }, [cible, duree, delai])
  return valeur
}
