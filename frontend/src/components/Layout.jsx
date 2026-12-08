import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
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
import { useT } from '../i18n'
import '../avance/avance.css'

function Logo() {
  return (
    <Link to="/" className="logo">
      <span className="logo-mark">
        <svg viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="8" cy="15" r="4" /><path d="M10.8 12.2 20 3M17 6l3 3M14.5 8.5l2 2" />
        </svg>
      </span>
      <span className="logo-text">rentili</span>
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

export default function Layout() {
  const { user } = useAuth()
  const { unread } = useMessaging()
  const { pathname } = useLocation()
  const [mobile, setMobile] = useState(false)
  const t = useT()
  // le panneau se referme quand on change de page ou avec Échap
  useEffect(() => { setMobile(false) }, [pathname]) // eslint-disable-line react-hooks/set-state-in-effect
  useEffect(() => {
    if (!mobile) return undefined
    const echap = (e) => { if (e.key === 'Escape') setMobile(false) }
    document.addEventListener('keydown', echap)
    return () => document.removeEventListener('keydown', echap)
  }, [mobile])
  return (
    <>
      <nav className="nav">
        <div className="wrap">
          <Logo />
          <div className="nav-links">
            <Liens user={user} unread={unread} />
            {user ? (
              <><NavLink to="/profil" className="hide-sm">{t('Mon profil')}</NavLink><UserMenu /></>
            ) : (
              <><NavLink to="/connexion">{t('Connexion')}</NavLink><Link to="/inscription" className="btn sm">{t("S'inscrire")}</Link></>
            )}
            <button type="button" className="palette-bouton" onClick={ouvrirPalette} aria-label={t('Menu rapide (Ctrl+K)')} title={t('Menu rapide (Ctrl+K)')}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg><kbd>Ctrl K</kbd>
            </button>
            {user && !user.is_staff && <Cloche />}
            <LangueBouton />
            <ThemeBouton />
            {/* téléphone : les liens passent dans un panneau */}
            <button type="button" className="nav-burger" aria-label={mobile ? t('Fermer le menu') : t('Ouvrir le menu')}
              aria-expanded={mobile} aria-controls="nav-mobile" onClick={() => setMobile((m) => !m)}>
              {user && unread > 0 && !mobile && <span className="nav-burger-point" aria-hidden="true" />}
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                {mobile ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
              </svg>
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
      <main><Outlet /></main>
      <footer className="foot">
        <div className="wrap row between">
          <span>© 2026 RENTILI — Rent Everything, Everywhere, Anytime</span>
        </div>
      </footer>
      <Assistant />
    </>
  )
}
