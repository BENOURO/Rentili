import { useEffect, useId, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../api/client'
import { useT } from '../i18n'
import { dt } from '../pages/reservations/format'

/** Recherche en direct dans l'accueil : les résultats s'affichent pendant qu'on tape (flèches + Entrée au clavier). */
export function RechercheVive() {
  const t = useT()
  const navigate = useNavigate()
  const id = useId()
  const [q, setQ] = useState('')
  const [res, setRes] = useState(null)
  const [actif, setActif] = useState(-1)
  const boite = useRef(null)

  useEffect(() => {
    const mot = q.trim()
    if (mot.length < 2) return undefined
    let fini = false
    const minuteur = window.setTimeout(() => {
      api(`/reservations/annonces/?search=${encodeURIComponent(mot)}`)
        .then((d) => { if (!fini) { setRes(d); setActif(-1) } })
        .catch(() => { if (!fini) setRes({ results: [], count: 0 }) })
    }, 250)
    return () => { fini = true; window.clearTimeout(minuteur) }
  }, [q])

  useEffect(() => {
    const dehors = (e) => { if (!boite.current?.contains(e.target)) setRes(null) }
    document.addEventListener('pointerdown', dehors)
    return () => document.removeEventListener('pointerdown', dehors)
  }, [])

  const liste = q.trim().length >= 2 ? res?.results?.slice(0, 5) || null : null
  const tout = () => navigate(`/annonces?search=${encodeURIComponent(q.trim())}`)
  const clavier = (e) => {
    if (!liste) return
    if (e.key === 'ArrowDown') { e.preventDefault(); setActif((a) => Math.min(liste.length, a + 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActif((a) => Math.max(-1, a - 1)) }
    else if (e.key === 'Escape') setRes(null)
    else if (e.key === 'Enter' && actif >= 0 && actif < liste.length) { e.preventDefault(); navigate(`/annonces/${liste[actif].id}`) }
  }

  return (
    <form className="ax-recherche" ref={boite} role="search" onSubmit={(e) => { e.preventDefault(); if (q.trim()) tout() }}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
      <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={clavier} placeholder={t('Que cherchez-vous ? Tente, perceuse, sono…')}
        aria-label={t('Rechercher un objet')} role="combobox" aria-expanded={!!liste} aria-controls={id} aria-autocomplete="list"
        aria-activedescendant={actif >= 0 && liste && actif < liste.length ? `${id}-${actif}` : undefined} autoComplete="off" />
      {liste && (
        <ul className="ax-resultats" id={id} role="listbox">
          {liste.length === 0 && <li className="ax-vide">{t('Rien pour « {q} » pour le moment.', { q: q.trim() })}</li>}
          {liste.map((a, k) => (
            <li key={a.id} id={`${id}-${k}`} role="option" aria-selected={actif === k}>
              <button type="button" className={actif === k ? 'actif' : undefined} onMouseEnter={() => setActif(k)} onClick={() => navigate(`/annonces/${a.id}`)}>
                {a.photos?.[0] ? <img src={a.photos[0].image} alt="" /> : <span className="ax-vignette-vide">{a.titre[0]}</span>}
                <span className="ax-res-texte"><b>{a.titre}</b><small>{a.ville} · {dt(a.prix_jour)} {t('/ jour')}</small></span>
                {a.libre_aujourdhui && <span className="ax-dispo">{t('Dispo')}</span>}
              </button>
            </li>
          ))}
          {liste.length > 0 && (
            <li role="option" aria-selected={actif === liste.length}>
              <button type="button" className={`ax-tout${actif === liste.length ? ' actif' : ''}`} onClick={tout}>
                {res.count > 1 ? t('Voir les {n} résultats', { n: res.count }) : t('Voir le résultat')} →
              </button>
            </li>
          )}
        </ul>
      )}
    </form>
  )
}

/** Calculette du chapitre « Payez les jours » : on fait glisser le nombre de jours, le total suit. */
export function Calculette({ prix = 25 }) {
  const t = useT()
  const [jours, setJours] = useState(3)
  return (
    <div className="ax-calc">
      <label htmlFor="ax-jours">{t('Tente à {p} DT par jour', { p: prix })}</label>
      <input id="ax-jours" type="range" min="1" max="14" value={jours} onChange={(e) => setJours(Number(e.target.value))}
        style={{ '--pct': `${((jours - 1) / 13) * 100}%` }} aria-valuetext={t('{n} jours', { n: jours })} />
      <p className="ax-calc-total" aria-live="polite">
        <span>{jours > 1 ? t('{n} jours', { n: jours }) : t('1 jour')}</span>
        <b>{jours * prix} DT</b>
      </p>
      <p className="ax-petit">{t('La caution est affichée à part et rendue au retour.')}</p>
    </div>
  )
}
