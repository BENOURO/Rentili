import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { useT } from '../i18n'
import { bienvenueEnAttente, bienvenueVue, chargerResume, EVT_BIENVENUE, salutation } from './arrivee'
import { lancerConfettis } from './confettis'
import { dt } from '../pages/reservations/format'
import './Bienvenue.css'

const DUREE = 15000 // le bandeau se range tout seul après 15 s (en pause tant que la souris est dessus)

/** Chiffre qui défile de 0 à n. */
const moinsDeMouvement = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
function Compteur({ n, delai = 0 }) {
  const [v, setV] = useState(() => (moinsDeMouvement() ? n : 0))
  useEffect(() => {
    if (moinsDeMouvement()) return undefined
    let raf = 0
    const debut = performance.now() + delai
    const pas = (t) => {
      const x = Math.min(1, Math.max(0, (t - debut) / 700))
      setV(Math.round(n * (1 - (1 - x) ** 3)))
      if (x < 1) raf = requestAnimationFrame(pas)
    }
    raf = requestAnimationFrame(pas)
    return () => cancelAnimationFrame(raf)
  }, [n, delai])
  return <b className="bv-n">{v}</b>
}

function quand(p, t) {
  if (p.en_cours) return t('Location en cours')
  if (p.dans_jours === 0) return t("Location aujourd'hui")
  if (p.dans_jours === 1) return t('Location demain')
  return t('Location dans {n} jours', { n: p.dans_jours })
}

/** Bandeau « Bonsoir Yasmine 👋 » montré une fois, juste après la connexion ou l'inscription. */
export default function Bienvenue() {
  const { user } = useAuth()
  const t = useT()
  const { pathname } = useLocation()
  const surPageAuth = pathname === '/connexion' || pathname === '/inscription' // on attend d'être arrivé
  const [origine, setOrigine] = useState(() => bienvenueEnAttente('bandeau'))
  const [data, setData] = useState(null)
  const [sortie, setSortie] = useState(false)
  const [pause, setPause] = useState(false)
  const reste = useRef(DUREE)

  useEffect(() => {
    const maj = () => setOrigine(bienvenueEnAttente('bandeau'))
    window.addEventListener(EVT_BIENVENUE, maj)
    return () => window.removeEventListener(EVT_BIENVENUE, maj)
  }, [])

  useEffect(() => {
    if (!user || !origine || surPageAuth) return undefined
    let fini = false
    const id = window.setTimeout(() => {
      // montré une seule fois par connexion : un rechargement ne le refait pas apparaître
      chargerResume().then((r) => {
        if (fini) return
        setData(r)
        bienvenueVue('bandeau')
        if (origine === 'inscription') window.setTimeout(() => lancerConfettis({ y: 140 }), 350) // premier jour : on fête ça
      })
        .catch(() => { if (!fini) setData({ prenom: user.first_name, vide: true }) })
    }, 450) // le temps que la porte s'ouvre
    return () => { fini = true; window.clearTimeout(id) }
  }, [user, origine, surPageAuth])

  const fermer = () => {
    setSortie(true)
    bienvenueVue('bandeau')
    window.setTimeout(() => { setOrigine(null); setData(null); setSortie(false) }, 380)
  }

  // fermeture automatique, en pause au survol
  useEffect(() => {
    if (!data || pause || sortie) return undefined
    const debut = performance.now()
    const id = window.setTimeout(fermer, reste.current)
    return () => { window.clearTimeout(id); reste.current -= performance.now() - debut }
  }, [data, pause, sortie])

  if (!user || !origine || !data || surPageAuth) return null

  const nouveau = origine === 'inscription'
  const elements = []
  if (nouveau) {
    elements.push({ to: '/profil/modifier', texte: t('Compléter mon profil') })
    elements.push({ to: '/annonces', texte: t('Parcourir les objets') })
    elements.push({ to: '/annonces/publier', texte: t('Publier une annonce') })
  } else if (!data.vide) {
    const p = data.prochaine_location
    if (p) elements.push({ to: '/reservations', texte: `${quand(p, t)} · ${p.titre}`, fort: true })
    if (data.demandes_recues) elements.push({ to: '/reservations?vue=recues', n: data.demandes_recues, texte: data.demandes_recues > 1 ? t('demandes à traiter') : t('demande à traiter') })
    if (data.messages_non_lus) elements.push({ to: '/messages', n: data.messages_non_lus, texte: data.messages_non_lus > 1 ? t('messages non lus') : t('message non lu') })
    if (data.demandes_envoyees) elements.push({ to: '/reservations', n: data.demandes_envoyees, texte: data.demandes_envoyees > 1 ? t('demandes envoyées en attente') : t('demande envoyée en attente') })
    if (data.nouveaux_pres) elements.push({ to: `/annonces?ville=${encodeURIComponent(data.ville)}`, n: data.nouveaux_pres, texte: data.nouveaux_pres > 1 ? t('nouveaux objets à {ville}', { ville: data.ville }) : t('nouvel objet à {ville}', { ville: data.ville }) })
  }
  const prenom = data.prenom || user.first_name

  return (
    <div className={`bv${sortie ? ' sortie' : ''}`} role="status" aria-live="polite"
      onMouseEnter={() => setPause(true)} onMouseLeave={() => setPause(false)} onFocus={() => setPause(true)}>
      <div className="bv-haut">
        <p className="bv-titre">
          {nouveau ? t('Bienvenue chez RENTILI, {nom} !', { nom: prenom }) : `${t(salutation())} ${prenom}`} <span className="bv-main" aria-hidden="true">👋</span>
        </p>
        <button type="button" className="bv-fermer" onClick={fermer} aria-label={t('Fermer')}>×</button>
      </div>
      <p className="bv-sous">
        {nouveau ? t('Ton compte est prêt. Par où commencer ?')
          : elements.length ? t("Voici ce qui t'attend aujourd'hui.") : t("Rien d'urgent aujourd'hui. Bonne visite !")}
      </p>
      {elements.length > 0 && (
        <ul className="bv-liste">
          {elements.map((e, k) => (
            <li key={e.to + e.texte} style={{ '--i': k }}>
              <Link to={e.to} onClick={fermer} className={e.fort ? 'fort' : undefined}>
                {e.n !== undefined && <Compteur n={e.n} delai={200 + k * 120} />}
                <span>{e.texte}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {!nouveau && data.depuis_derniere_visite?.total > 0 && (
        <div className="bv-depuis">
          <p>{data.depuis_derniere_visite.total > 1
            ? t('Depuis ta dernière visite : {n} nouveaux objets', { n: data.depuis_derniere_visite.total })
            : t('Depuis ta dernière visite : 1 nouvel objet')}</p>
          <div className="bv-objets">
            {data.depuis_derniere_visite.objets.map((o, k) => (
              <Link key={o.id} to={`/annonces/${o.id}`} onClick={fermer} className="bv-objet" style={{ '--i': k }}>
                {o.photo ? <img src={o.photo} alt="" /> : <span className="bv-objet-vide">{o.titre[0]}</span>}
                <span><b>{o.titre}</b><small>{o.ville} · {dt(o.prix_jour)}</small></span>
              </Link>
            ))}
          </div>
        </div>
      )}
      <span className="bv-temps" style={{ animationPlayState: pause ? 'paused' : 'running', animationDuration: `${DUREE}ms` }} aria-hidden="true" />
    </div>
  )
}
