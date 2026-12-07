import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client'
import { useT } from '../i18n'
import { useToast } from './Toast'

const INTERVALLE = 30000 // vérifie toutes les 30 s, seulement quand l'onglet est visible

/** Cloche du menu : messages non lus + demandes à traiter. Elle s'agite quand quelque chose de nouveau arrive. */
export default function Cloche() {
  const t = useT()
  const notify = useToast()
  const [r, setR] = useState(null)
  const [ouvert, setOuvert] = useState(false)
  const [agite, setAgite] = useState(false)
  const avant = useRef(null)
  const boite = useRef(null)

  useEffect(() => {
    let fini = false
    const verifier = () => {
      if (document.hidden) return
      api('/users/me/resume/').then((d) => {
        if (fini) return
        const p = avant.current
        if (p) { // pas au premier chargement : seulement ce qui vient d'arriver
          const msg = d.messages_non_lus - p.messages_non_lus
          const dem = d.demandes_recues - p.demandes_recues
          if (msg > 0 || dem > 0) {
            setAgite(true)
            window.setTimeout(() => setAgite(false), 1000)
            if (dem > 0) notify(dem > 1 ? t('{n} nouvelles demandes de réservation', { n: dem }) : t('Nouvelle demande de réservation'))
            if (msg > 0) notify(msg > 1 ? t('{n} nouveaux messages', { n: msg }) : t('Nouveau message'))
          }
        }
        avant.current = d
        setR(d)
      }).catch(() => {})
    }
    verifier()
    const id = window.setInterval(verifier, INTERVALLE)
    document.addEventListener('visibilitychange', verifier)
    return () => { fini = true; window.clearInterval(id); document.removeEventListener('visibilitychange', verifier) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!ouvert) return undefined
    const fermer = (e) => { if (!boite.current?.contains(e.target)) setOuvert(false) }
    const echap = (e) => { if (e.key === 'Escape') setOuvert(false) }
    document.addEventListener('click', fermer)
    document.addEventListener('keydown', echap)
    return () => { document.removeEventListener('click', fermer); document.removeEventListener('keydown', echap) }
  }, [ouvert])

  const total = r ? r.messages_non_lus + r.demandes_recues : 0
  const lignes = []
  if (r?.demandes_recues) lignes.push({ to: '/reservations?vue=recues', n: r.demandes_recues, texte: r.demandes_recues > 1 ? t('demandes à traiter') : t('demande à traiter') })
  if (r?.messages_non_lus) lignes.push({ to: '/messages', n: r.messages_non_lus, texte: r.messages_non_lus > 1 ? t('messages non lus') : t('message non lu') })
  const p = r?.prochaine_location
  if (p && p.dans_jours <= 7) lignes.push({ to: '/reservations', texte: `${p.en_cours ? t('Location en cours') : p.dans_jours === 0 ? t("Location aujourd'hui") : p.dans_jours === 1 ? t('Location demain') : t('Location dans {n} jours', { n: p.dans_jours })} · ${p.titre}` })

  return (
    <div className="cloche" ref={boite}>
      <button type="button" className={`cloche-bouton${agite ? ' agite' : ''}`} onClick={() => setOuvert((o) => !o)}
        aria-haspopup="true" aria-expanded={ouvert} aria-label={total ? t('Notifications : {n} nouvelles', { n: total }) : t('Notifications')}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
        {total > 0 && <span className="cloche-pastille">{total > 9 ? '9+' : total}</span>}
      </button>
      {ouvert && (
        <div className="cloche-panneau" role="menu">
          <p className="cloche-titre">{t('Notifications')}</p>
          {lignes.length ? lignes.map((l) => (
            <Link key={l.to + l.texte} to={l.to} role="menuitem" onClick={() => setOuvert(false)}>
              {l.n !== undefined && <b>{l.n}</b>}<span>{l.texte}</span>
            </Link>
          )) : <p className="cloche-vide">{t('Rien de nouveau pour le moment.')}</p>}
        </div>
      )}
    </div>
  )
}
