import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { api } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import { LANGUES, changerLangue, useLangue, useT } from '../i18n'
import { basculerSon, useSon } from './son'
import { basculerTheme, useTheme } from './theme'
import './Palette.css'

/** Les pages et actions proposées. `prive` : seulement une fois connecté. `membre` : cachée à l'administrateur. `mots` : autres mots qui la retrouvent. */
const PAGES = [
  { to: '/', membre: true, titre: 'Accueil', mots: 'home accueil maison', ico: 'M3 11l9-7 9 7M5 10v10h14V10' },
  { to: '/annonces', membre: true, titre: 'Objets', mots: 'objets annonces catalogue louer items', ico: 'M4 7l8-4 8 4v10l-8 4-8-4zM4 7l8 4 8-4M12 11v10' },
  { to: '/annonces/publier', membre: true, titre: 'Publier une annonce', mots: 'publier proposer ajouter objet post', prive: true, ico: 'M12 5v14M5 12h14' },
  { to: '/reservations', membre: true, titre: 'Mes réservations', mots: 'reservations locations demandes bookings', prive: true, ico: 'M3 10h18M8 3v4M16 3v4M5 5h14v16H5z' },
  { to: '/reservations?vue=recues', membre: true, titre: 'Demandes reçues', mots: 'demandes recues proprietaire requests', prive: true, ico: 'M4 4h16v12H5l-1 4zM8 9h8M8 12h5' },
  { to: '/messages', membre: true, titre: 'Messages', mots: 'messages discussions chat conversations', prive: true, ico: 'M4 5h16v11H8l-4 4z' },
  { to: '/favoris', membre: true, titre: 'Mes favoris', mots: 'favoris coeur aimes favourites', prive: true, ico: 'M12 20s-7-4.4-8.8-8.8C2 8 4 5 7 5c2 0 3.5 1 5 3 1.5-2 3-3 5-3 3 0 5 3 3.8 6.2C19 15.6 12 20 12 20z' },
  { to: '/alertes', membre: true, titre: 'Mes alertes', mots: 'alertes notifications recherche alerts', prive: true, ico: 'M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10.3 21a1.9 1.9 0 0 0 3.4 0' },
  { to: '/profil', titre: 'Mon profil', mots: 'profil compte badges gains profile', prive: true, ico: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0' },
  { to: '/profil/modifier', titre: 'Modifier mon profil', mots: 'modifier photo bio telephone edit', prive: true, ico: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4' },
  { to: '/profil/preferences', membre: true, titre: 'Mes préférences de location', mots: 'preferences budget ville categories', prive: true, ico: 'M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M14 4v4M8 10v4M16 16v4' },
  { to: '/membres', titre: 'Membres', mots: 'membres utilisateurs communaute members', prive: true, ico: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M17 11a3 3 0 1 0 0-6M22 21a6 6 0 0 0-5-6' },
  { to: '/avis', titre: 'Avis', mots: 'avis notes reviews etoiles', prive: true, ico: 'M12 2l2.9 6.9L22 9.6l-5.5 4.8L18 22l-6-3.6L6 22l1.5-7.6L2 9.6l7.1-.7z' },
  { to: '/mes-statistiques', membre: true, titre: 'Mes statistiques', mots: 'statistiques vues stats chiffres', prive: true, ico: 'M4 20V10M10 20V4M16 20v-7M22 20H2' },
  { to: '/connexion', titre: 'Connexion', mots: 'connexion login se connecter', public: true, ico: 'M10 17l5-5-5-5M15 12H3M15 3h6v18h-6' },
  { to: '/inscription', titre: "S'inscrire", mots: 'inscription creer compte register', public: true, ico: 'M15 19a6 6 0 0 0-12 0M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM19 8v6M16 11h6' },
]

const sansAccents = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** Menu rapide Ctrl+K (⌘K sur Mac, ou « / ») : on tape, on va directement à la page, à l'objet ou à l'action. */
export default function Palette() {
  const [ouvert, setOuvert] = useState(false)
  useEffect(() => {
    const touche = (e) => {
      const ecrit = e.target.closest?.('input, textarea, select, [contenteditable="true"]')
      if ((e.key === 'k' || e.key === 'K') && (e.ctrlKey || e.metaKey)) { e.preventDefault(); setOuvert((o) => !o) }
      else if (e.key === '/' && !ecrit && !e.ctrlKey && !e.metaKey) { e.preventDefault(); setOuvert(true) }
    }
    const ouvrir = () => setOuvert(true)
    document.addEventListener('keydown', touche)
    window.addEventListener('rentili:palette', ouvrir)
    return () => { document.removeEventListener('keydown', touche); window.removeEventListener('rentili:palette', ouvrir) }
  }, [])
  return ouvert ? createPortal(<Fenetre fermer={() => setOuvert(false)} />, document.body) : null
}

function Fenetre({ fermer }) {
  const t = useT()
  const navigate = useNavigate()
  const { user } = useAuth()
  const theme = useTheme()
  const son = useSon()
  const langue = useLangue()
  const [q, setQ] = useState('')
  const [objets, setObjets] = useState([])
  const [actif, setActif] = useState(0)
  const liste = useRef(null)
  const champ = useRef(null)
  const avant = useRef(document.activeElement)

  useEffect(() => {
    champ.current?.focus()
    const retour = avant.current
    return () => retour?.focus?.()
  }, [])

  // objets du catalogue qui correspondent (après une courte pause dans la frappe)
  useEffect(() => {
    const mot = q.trim()
    if (mot.length < 2) return undefined
    let annule = false
    const id = window.setTimeout(() => {
      api(`/reservations/annonces/?search=${encodeURIComponent(mot)}`)
        .then((d) => { if (!annule) setObjets((d.results || []).slice(0, 5)) })
        .catch(() => { if (!annule) setObjets([]) })
    }, 180)
    return () => { annule = true; window.clearTimeout(id) }
  }, [q])

  const resultats = useMemo(() => {
    const mot = sansAccents(q.trim())
    const correspond = (texte) => !mot || mot.split(/\s+/).every((m) => sansAccents(texte).includes(m))
    const pages = PAGES.filter((p) => (user ? !p.public : !p.prive)).filter((p) => !(user?.is_staff && p.membre))
      .filter((p) => correspond(`${t(p.titre)} ${p.titre} ${p.mots}`))
      .map((p) => ({ cle: `p${p.to}`, groupe: t('Pages'), titre: t(p.titre), ico: p.ico, faire: () => navigate(p.to) }))
    const autresLangues = LANGUES.filter((l) => l.code !== langue)
    const actions = [
      { cle: 'theme', titre: theme === 'dark' ? t('Passer en mode clair') : t('Passer en mode sombre'), mots: 'theme sombre clair dark light nuit', ico: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z', faire: basculerTheme },
      { cle: 'son', titre: son ? t('Couper les sons') : t('Activer les sons'), mots: 'son sound audio muet', ico: 'M11 5L6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7', faire: basculerSon },
      ...autresLangues.map((l) => ({ cle: `l${l.code}`, titre: t('Langue : {nom}', { nom: l.nom || l.code }), mots: `langue language ${l.code} ${l.nom || ''}`, ico: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18', faire: () => changerLangue(l.code) })),
    ].filter((a) => correspond(`${a.titre} ${a.mots}`)).map((a) => ({ ...a, groupe: t('Actions') }))
    const trouves = q.trim().length >= 2 && !user?.is_staff ? objets.map((o) => ({
      cle: `o${o.id}`, groupe: t('Objets'), titre: o.titre, detail: `${o.ville} · ${Number(o.prix_jour)} DT ${t('/ jour')}`,
      photo: o.photos?.[0]?.image, faire: () => navigate(`/annonces/${o.id}`),
    })) : []
    return [...trouves, ...pages, ...actions]
  }, [q, objets, user, theme, son, langue, navigate, t])

  const choisi = Math.min(actif, Math.max(0, resultats.length - 1))
  useEffect(() => { liste.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }) }, [choisi])

  const lancer = (r) => { if (!r) return; fermer(); r.faire() }
  const clavier = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); fermer() }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setActif((choisi + 1) % Math.max(1, resultats.length)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActif((choisi - 1 + resultats.length) % Math.max(1, resultats.length)) }
    else if (e.key === 'Enter') { e.preventDefault(); lancer(resultats[choisi]) }
  }

  let groupe = null
  return (
    <div className="palette-fond" onMouseDown={(e) => { if (e.target === e.currentTarget) fermer() }}>
      <div className="palette" role="dialog" aria-modal="true" aria-label={t('Menu rapide')}>
        <div className="palette-champ">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
          <input ref={champ} value={q} onChange={(e) => { setQ(e.target.value); setActif(0) }} onKeyDown={clavier}
            placeholder={t('Aller à… une page, un objet, une action')} role="combobox" aria-expanded="true" aria-controls="palette-liste"
            aria-activedescendant={resultats[choisi] ? `pal-${resultats[choisi].cle}` : undefined} />
          <kbd>Esc</kbd>
        </div>
        <ul className="palette-liste" id="palette-liste" role="listbox" ref={liste}>
          {resultats.length === 0 && <li className="palette-vide">{t('Rien pour « {q} »', { q })}</li>}
          {resultats.map((r, i) => {
            const titreGroupe = r.groupe !== groupe ? (groupe = r.groupe) : null
            return (
              <li key={r.cle} role="presentation">
                {titreGroupe && <span className="palette-groupe">{titreGroupe}</span>}
                <button type="button" id={`pal-${r.cle}`} role="option" aria-selected={i === choisi} tabIndex={-1}
                  onMouseMove={() => setActif(i)} onClick={() => lancer(r)}>
                  {r.photo ? <img src={r.photo} alt="" /> : (
                    <span className="palette-ico"><svg viewBox="0 0 24 24" aria-hidden="true"><path d={r.ico || 'M4 7l8-4 8 4v10l-8 4-8-4z'} /></svg></span>
                  )}
                  <span className="palette-texte"><b>{r.titre}</b>{r.detail && <small>{r.detail}</small>}</span>
                  <span className="palette-entree" aria-hidden="true">↵</span>
                </button>
              </li>
            )
          })}
        </ul>
        <p className="palette-pied"><kbd>↑</kbd><kbd>↓</kbd> {t('choisir')} · <kbd>↵</kbd> {t('ouvrir')} · <kbd>Ctrl</kbd>+<kbd>K</kbd> {t('à tout moment')}</p>
      </div>
    </div>
  )
}
