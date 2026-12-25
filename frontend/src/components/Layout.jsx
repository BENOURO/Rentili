import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate, useNavigationType } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import Avatar from './Avatar'
import { useToast } from './Toast'
import { useMessaging } from '../messaging/MessagingContext'
import EmailBanner from '../avance/EmailBanner'
import Assistant from './Assistant'
import ThemeBouton from './ThemeBouton'
import LangueBouton from './LangueBouton'
import Bienvenue from './Bienvenue'
import AuRevoir from './AuRevoir'
import Cloche from './Cloche'
import TransitionsPages from './TransitionsPages'
import Compagnon from './Compagnon'
import Palette from './Palette'
import { ouvrirPalette } from './evenements'
import { viderFavoris } from './favoris'
import { installer, useInstallable } from './pwa'
import { useLangue, useT } from '../i18n'
import '../avance/avance.css'
import './Layout.css'

/** Le logo : une petite porte bleue, et la clé qui l'ouvre. */
export function Logo({ to = '/' }) {
  return (
    <Link to={to} className="logo" aria-label="RENTILI">
      <span className="logo-porte" aria-hidden="true">
        <svg viewBox="0 0 40 48">
          <path className="logo-arc" d="M0 48V20a20 20 0 0 1 40 0v28z" />
          <path className="logo-bois" d="M4 48V20a16 16 0 0 1 32 0v28z" />
          <g className="logo-cle"><circle cx="16.5" cy="29" r="5" /><path d="M20.2 25.4 30 15.6M26.4 19.2l3.4 3.4M23.4 22.2l2.3 2.3" /></g>
        </svg>
      </span>
      <span className="logo-texte">rentili</span>
    </Link>
  )
}

function UserMenu() {
  const { user, logout } = useAuth()
  const notify = useToast()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const t = useT()
  useEffect(() => {
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }
    document.addEventListener('click', close)
    return () => document.removeEventListener('click', close)
  }, [])

  const [adieu, setAdieu] = useState(false)
  const installable = useInstallable()
  async function onLogout() {
    const fin = async () => {
      navigate('/')  // quitter d'abord la page protégée, sinon elle redirigerait vers la connexion
      await logout()
      viderFavoris()
      setAdieu(false)
      notify(t('Vous êtes déconnecté.'))
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { fin(); return }
    setAdieu(true) // Cloudee dit au revoir, puis on se déconnecte
    window.setTimeout(fin, 1500)
  }

  return (
    <div className="menu" ref={ref}>
      {adieu && <AuRevoir prenom={user.first_name} />}
      <button className="menu-trigger" onClick={() => setOpen((o) => !o)} aria-label={t('Menu du compte')}><Avatar user={user} /></button>
      {open && (
        <div className="menu-panel" onClick={() => setOpen(false)}>
          <div className="menu-head"><b>{user.first_name} {user.last_name}</b><div className="muted small">{user.email}</div></div>
          <hr />
          <Link to="/profil">{t('Mon profil')}</Link>
          {!user.is_staff && (
            <>
              <Link to="/reservations">{t('Mes réservations')}</Link>
              <Link to="/favoris">{t('Mes favoris')}</Link>
              <Link to="/alertes">{t('Mes alertes')}</Link>
              <Link to="/annonces?mine=true">{t('Mes annonces')}</Link>
              <Link to="/mes-statistiques">{t('Statistiques de mes annonces')}</Link>
              <Link to="/messages">{t('Messages')}</Link>
              <Link to="/avis">{t('Mes avis')}</Link>
            </>
          )}
          <Link to="/profil/modifier">{t('Modifier mon profil')}</Link>
          {!user.is_staff && <Link to="/profil/preferences">{t('Mes préférences')}</Link>}
          {user.is_staff && <Link to="/administration">{t('Espace administrateur')}</Link>}
          {installable && <button onClick={() => installer()}>{t("Installer l'application")}</button>}
          <hr />
          <button onClick={onLogout}>{t('Se déconnecter')}</button>
        </div>
      )}
    </div>
  )
}

/** Liens du menu, communs à la barre (ordinateur) et au panneau ☰ (téléphone). */
function Liens({ user, unread }) {
  const t = useT()
  const membre = !user?.is_staff // l'administrateur ne voit ni les objets, ni les réservations, ni les messages
  return (
    <>
      {membre && <NavLink to="/annonces">{t('Objets')}</NavLink>}
      {user && membre && <NavLink to="/reservations">{t('Réservations')}</NavLink>}
      {user && <NavLink to="/membres">{t('Membres')}</NavLink>}
      {user && <NavLink to="/avis">{t('Avis')}</NavLink>}
      {user && membre && <NavLink to="/messages">{t('Messages')}{unread > 0 && <span className="badge">{unread}</span>}</NavLink>}
      {user?.is_staff && <NavLink to="/administration">{t('Admin')}</NavLink>}
    </>
  )
}

/** Une rangée de clous sous le lien de la page ouverte ; elle glisse d'un lien à l'autre. */
function useMarque(boite, cle) {
  useLayoutEffect(() => {
    const el = boite.current
    if (!el) return undefined
    const poser = () => {
      const a = el.querySelector('a.active:not(.btn)')
      el.classList.toggle('sans-marque', !a || !a.offsetWidth)
      if (!a) return
      el.style.setProperty('--m-x', `${a.offsetLeft}px`)
      el.style.setProperty('--m-l', `${a.offsetWidth}px`)
    }
    poser()
    const ro = new ResizeObserver(poser)
    ro.observe(el)
    return () => ro.disconnect()
  }, [boite, cle])
}

const ICONES = {
  objets: 'M4 21V10a8 8 0 0 1 16 0v11zM12 2.5V21M9.2 13.5h.01M14.8 13.5h.01',
  reservations: 'M8 20a4.2 4.2 0 1 0 0-8.4A4.2 4.2 0 0 0 8 20zM11 12.8 20 3.8M16.6 7.2l3 3M13.8 10l2 2',
  publier: 'M12 5v14M5 12h14',
  messages: 'M4 5h16v11H9l-5 4z',
  profil: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 21a7.5 7.5 0 0 1 15 0',
}
const Icone = ({ nom }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONES[nom]} /></svg>

/** Téléphone : les cinq gestes de tous les jours, sous le pouce. */
function OngletsBas({ unread }) {
  const t = useT()
  useEffect(() => {
    document.documentElement.classList.add('avec-onglets')
    return () => document.documentElement.classList.remove('avec-onglets')
  }, [])
  return (
    <nav className="onglets-bas" aria-label={t('Raccourcis')}>
      <NavLink to="/annonces" end><Icone nom="objets" /><span>{t('Objets')}</span></NavLink>
      <NavLink to="/reservations"><Icone nom="reservations" /><span>{t('Réservations')}</span></NavLink>
      <NavLink to="/annonces/publier" className="onglet-publier" aria-label={t('Publier une annonce')}><Icone nom="publier" /></NavLink>
      <NavLink to="/messages"><Icone nom="messages" /><span>{t('Messages')}</span>{unread > 0 && <b className="badge">{unread}</b>}</NavLink>
      <NavLink to="/profil"><Icone nom="profil" /><span>{t('Profil')}</span></NavLink>
    </nav>
  )
}

function Pied({ user }) {
  const t = useT()
  const membre = !user?.is_staff
  return (
    <footer className="pied">
      <div className="wrap">
        <Logo />
        <nav aria-label={t('Pied de page')}>
          {membre && <Link to="/annonces">{t('Objets')}</Link>}
          {membre && <Link to="/annonces/publier">{t('Publier une annonce')}</Link>}
          <Link to="/avis">{t('Avis')}</Link>
          {user ? <Link to="/profil">{t('Mon profil')}</Link> : <Link to="/connexion">{t('Connexion')}</Link>}
        </nav>
        <p lang="en" dir="ltr">© 2026 RENTILI. Rent everything, everywhere, anytime.</p>
      </div>
    </footer>
  )
}

export default function Layout() {
  const { user } = useAuth()
  const { unread } = useMessaging()
  const { pathname, hash } = useLocation()
  const arrivee = useNavigationType()
  // une nouvelle page s'ouvre en haut ; le bouton Précédent du navigateur revient où on était
  useLayoutEffect(() => { if (arrivee !== 'POP' && !hash) window.scrollTo(0, 0) }, [pathname]) // eslint-disable-line react-hooks/exhaustive-deps
  const [mobile, setMobile] = useState(false)
  const [haut, setHaut] = useState(true) // tout en haut de la page : la barre se fond dans le mur
  const liens = useRef(null)
  const t = useT()
  const langue = useLangue()
  useMarque(liens, `${pathname}|${langue}|${user?.id}|${unread > 0}`)
  // le panneau se referme quand on change de page ou avec Échap
  useEffect(() => { setMobile(false) }, [pathname]) // eslint-disable-line react-hooks/set-state-in-effect
  useEffect(() => {
    if (!mobile) return undefined
    const echap = (e) => { if (e.key === 'Escape') setMobile(false) }
    document.addEventListener('keydown', echap)
    return () => document.removeEventListener('keydown', echap)
  }, [mobile])
  useEffect(() => {
    const voir = () => setHaut(window.scrollY < 12)
    voir()
    window.addEventListener('scroll', voir, { passive: true })
    return () => window.removeEventListener('scroll', voir)
  }, [])
  const membre = user && !user.is_staff
  return (
    <>
      <a className="aller-contenu" href="#contenu">{t('Aller au contenu')}</a>
      <nav className={`nav${haut && !mobile ? ' en-haut' : ''}${pathname === '/' ? ' sur-mur' : ''}`} aria-label={t('Menu principal')}>
        <div className="wrap">
          <Logo />
          <div className="nav-links" ref={liens}>
            <Liens user={user} unread={unread} />
            <span className="nav-marque" aria-hidden="true" />
          </div>
          <div className="nav-outils">
            <button type="button" className="outil outil-large" onClick={ouvrirPalette} aria-label={t('Menu rapide (Ctrl+K)')} title={t('Menu rapide (Ctrl+K)')}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg><kbd>Ctrl K</kbd>
            </button>
            <LangueBouton />
            <ThemeBouton />
            {membre && <Cloche />}
            {membre && <Link to="/annonces/publier" className="btn sm nav-publier">{t('Publier')}</Link>}
            {user ? <UserMenu /> : (
              <><NavLink to="/connexion" className="nav-connexion">{t('Connexion')}</NavLink><Link to="/inscription" className="btn sm">{t("S'inscrire")}</Link></>
            )}
            {/* téléphone : les liens passent dans un panneau */}
            <button type="button" className="outil nav-burger" aria-label={mobile ? t('Fermer le menu') : t('Ouvrir le menu')}
              aria-expanded={mobile} aria-controls="nav-mobile" onClick={() => setMobile((m) => !m)}>
              <svg viewBox="0 0 24 24" aria-hidden="true">{mobile ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h10" />}</svg>
            </button>
          </div>
        </div>
        {mobile && (
          <div className="nav-mobile" id="nav-mobile">
            <Liens user={user} unread={unread} />
            {user ? <NavLink to="/profil">{t('Mon profil')}</NavLink> : <NavLink to="/connexion">{t('Connexion')}</NavLink>}
          </div>
        )}
      </nav>
      <EmailBanner />
      <Bienvenue />
      <TransitionsPages />
      <Palette />
      <Compagnon />
      <main id="contenu" tabIndex={-1}><Outlet /></main>
      <Pied user={user} />
      {membre && <OngletsBas unread={unread} />}
      <Assistant />
    </>
  )
}
