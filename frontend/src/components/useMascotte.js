import { useCallback, useEffect, useRef, useState } from 'react'

const ASSOUPI_MS = 25000 // sans rien faire : la mascotte somnole…
const ENDORMI_MS = 45000 // …puis s'endort

/**
 * Ce que Kirby et Cloudee ont en commun :
 * - `reagir(humeur, ms)` : une réaction passagère (colère, joie…), puis l'humeur normale revient ;
 * - `calmer()` : arrête tout de suite la réaction en cours (ex. on clique dans le mot de passe : elle se détourne) ;
 * - `sommeil` : 0 éveillé, 1 somnole, 2 dort ; au moindre geste elle se réveille (en râlant un peu).
 */
export default function useMascotte(reveil) {
  const [eclair, setEclair] = useState(null)
  const [sommeil, setSommeil] = useState(0)
  const timer = useRef(0)
  const sommeilRef = useRef(0)
  const reveilRef = useRef(reveil)
  useEffect(() => { reveilRef.current = reveil })

  const reagir = useCallback((humeur, ms = 2600) => {
    window.clearTimeout(timer.current)
    setEclair(humeur)
    timer.current = window.setTimeout(() => setEclair(null), ms)
  }, [])
  const calmer = useCallback(() => { window.clearTimeout(timer.current); setEclair(null) }, [])

  useEffect(() => {
    let t1 = 0
    let t2 = 0
    const armer = () => {
      window.clearTimeout(t1); window.clearTimeout(t2)
      t1 = window.setTimeout(() => { sommeilRef.current = 1; setSommeil(1) }, ASSOUPI_MS)
      t2 = window.setTimeout(() => { sommeilRef.current = 2; setSommeil(2) }, ENDORMI_MS)
    }
    const activite = () => {
      if (sommeilRef.current === 2) reagir({ state: 'waking', message: reveilRef.current }, 1800)
      if (sommeilRef.current) { sommeilRef.current = 0; setSommeil(0) }
      armer()
    }
    const evts = ['mousemove', 'keydown', 'pointerdown', 'focusin']
    evts.forEach((e) => window.addEventListener(e, activite, { passive: true }))
    armer()
    return () => {
      window.clearTimeout(t1); window.clearTimeout(t2); window.clearTimeout(timer.current)
      evts.forEach((e) => window.removeEventListener(e, activite))
    }
  }, [reagir])

  return { eclair, reagir, calmer, sommeil }
}
