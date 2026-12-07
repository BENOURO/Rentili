import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Cloudee, { CLOUDEE_LIBRARY } from './Cloudee'
import { useT } from '../i18n'

/** Déconnexion : Cloudee fait au revoir de la main, puis s'endort ; la page se voile doucement (≈ 1,6 s). */
export default function AuRevoir({ prenom }) {
  const t = useT()
  const mascotte = useRef(null)
  const [dort, setDort] = useState(false)
  useEffect(() => {
    mascotte.current?.poke('nod')
    const a = window.setTimeout(() => mascotte.current?.poke('nod'), 420)
    const b = window.setTimeout(() => setDort(true), 900)
    return () => { window.clearTimeout(a); window.clearTimeout(b) }
  }, [])
  return createPortal(
    <div className="au-revoir" role="status" aria-live="polite">
      <div className="au-revoir-boite">
        <Cloudee ref={mascotte} library={CLOUDEE_LIBRARY} size={170}
          state={dort ? 'sleeping' : 'happy'} face={dort ? undefined : 'wink'} ariaLabel="Cloudee" />
        <p>{dort ? t('Zzz… À bientôt !') : prenom ? t('À bientôt, {nom} !', { nom: prenom }) : t('À bientôt !')}</p>
      </div>
    </div>,
    document.body,
  )
}
