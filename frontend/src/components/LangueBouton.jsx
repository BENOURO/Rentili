import { useEffect, useRef, useState } from 'react'
import { changerLangue, LANGUES, useLangue, useT } from '../i18n'

/** Choix de la langue dans le menu : FR / EN / ع. */
export default function LangueBouton() {
  const code = useLangue()
  const t = useT()
  const [ouvert, setOuvert] = useState(false)
  const boite = useRef(null)
  useEffect(() => {
    if (!ouvert) return undefined
    const fermer = (e) => { if (!boite.current?.contains(e.target)) setOuvert(false) }
    const echap = (e) => { if (e.key === 'Escape') setOuvert(false) }
    document.addEventListener('click', fermer)
    document.addEventListener('keydown', echap)
    return () => { document.removeEventListener('click', fermer); document.removeEventListener('keydown', echap) }
  }, [ouvert])
  const actuelle = LANGUES.find((l) => l.code === code)
  return (
    <div className="langue" ref={boite}>
      <button type="button" className="langue-bouton" onClick={() => setOuvert((o) => !o)}
        aria-haspopup="true" aria-expanded={ouvert} aria-label={t('Langue : {nom}', { nom: actuelle.nom })}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9M12 3C9.5 5.6 8.2 8.6 8.2 12s1.3 6.4 3.8 9" />
        </svg>
        <span>{actuelle.court}</span>
      </button>
      {ouvert && (
        <ul className="langue-menu" role="menu">
          {LANGUES.map((l) => (
            <li key={l.code} role="none">
              <button type="button" role="menuitemradio" aria-checked={l.code === code} lang={l.code} dir={l.dir}
                onClick={() => { changerLangue(l.code); setOuvert(false) }}>
                {l.nom}{l.code === code && <span aria-hidden="true"> ✓</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
