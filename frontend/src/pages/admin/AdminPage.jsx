import { useEffect, useState } from 'react'
import { Navigate, NavLink, Outlet, useLocation } from 'react-router-dom'
import { api } from '../../api/client'
import { useAuth } from '../../auth/AuthContext'
import '../../avance/avance.css'
import '../reservations/reservations.css'

/** Espace administrateur (US09, US20, US28, US34 à US36, US43), réservé aux comptes « staff ». */
export default function AdminPage() {
  const { user, loading } = useAuth()
  const location = useLocation()
  const [compteurs, setCompteurs] = useState(null)

  useEffect(() => {
    if (user?.is_staff) api('/administration/tableau-de-bord/').then(setCompteurs).catch(() => {})
  }, [user, location.pathname])

  if (loading) return <div className="wrap page muted">Chargement…</div>
  if (!user) return <Navigate to="/connexion" replace state={{ from: location.pathname }} />
  if (!user.is_staff) return <div className="wrap page"><div className="empty"><h3>Accès réservé aux administrateurs</h3></div></div>

  const n = (v) => (v ? <span className="badge">{v}</span> : null)
  return (
    <div className="wrap page">
      <div className="admin-layout">
        <nav className="admin-nav" aria-label="Administration">
          <NavLink end to="/administration">Tableau de bord</NavLink>
          <NavLink to="/administration/signalements">Signalements {n(compteurs?.moderation.signalements_ouverts)}</NavLink>
          <NavLink to="/administration/avis">Avis suspects {n(compteurs?.avis.en_attente)}</NavLink>
          <NavLink to="/administration/messages">Messages signalés</NavLink>
          <NavLink to="/administration/utilisateurs">Utilisateurs</NavLink>
          <NavLink to="/administration/annonces">Statistiques annonces</NavLink>
          <NavLink to="/administration/prevision">Prévision demande</NavLink>
        </nav>
        <div style={{ minWidth: 0 }}><Outlet /></div>
      </div>
    </div>
  )
}
