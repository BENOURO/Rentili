import { Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import ProtectedRoute from './components/ProtectedRoute'
import PasPourAdmin from './components/PasPourAdmin'
import FavorisPage from './pages/reservations/FavorisPage'
import AlertesPage from './pages/reservations/AlertesPage'
import HomePage from './pages/HomePage'
import DeleteAccountPage from './pages/users/DeleteAccountPage'
import EditProfilePage from './pages/users/EditProfilePage'
import LoginPage from './pages/users/LoginPage'
import MembersPage from './pages/users/MembersPage'
import ProfilePage from './pages/users/ProfilePage'
import PublicProfilePage from './pages/users/PublicProfilePage'
import RegisterPage from './pages/users/RegisterPage'
import MessagesPage from './pages/messaging/MessagesPage'
import AvisPage from './pages/AvisPage'
import AnnoncePage from './pages/reservations/AnnoncePage'
import AnnoncesPage from './pages/reservations/AnnoncesPage'
import MesReservationsPage from './pages/reservations/MesReservationsPage'
import AnnonceFormPage from './pages/reservations/AnnonceFormPage'
import MesStatistiquesPage, { StatistiquesAnnoncePage } from './pages/reservations/StatistiquesPage'
import ForgotPasswordPage from './pages/users/ForgotPasswordPage'
import ResetPasswordPage from './pages/users/ResetPasswordPage'
import VerifyEmailPage from './pages/users/VerifyEmailPage'
import PreferencesPage from './pages/users/PreferencesPage'
import AdminPage from './pages/admin/AdminPage'
import Dashboard from './pages/admin/Dashboard'
import Signalements from './pages/admin/Signalements'
import AvisSuspects from './pages/admin/AvisSuspects'
import MessagesSignales from './pages/admin/MessagesSignales'
import Utilisateurs from './pages/admin/Utilisateurs'
import StatistiquesAnnonces from './pages/admin/StatistiquesAnnonces'
import PrevisionDemande from './pages/admin/PrevisionDemande'
import './App.css'

const privatePage = (page) => <ProtectedRoute>{page}</ProtectedRoute>
// pages des membres : l'administrateur n'y a pas accès (il est renvoyé vers /administration)
const membre = (page) => <PasPourAdmin>{page}</PasPourAdmin>

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={membre(<HomePage />)} />

        {/* Module « Gestion des utilisateurs » */}
        <Route path="connexion" element={<LoginPage />} />
        <Route path="inscription" element={<RegisterPage />} />
        <Route path="profil" element={privatePage(<ProfilePage />)} />
        <Route path="profil/modifier" element={privatePage(<EditProfilePage />)} />
        <Route path="profil/supprimer" element={privatePage(<DeleteAccountPage />)} />
        <Route path="membres" element={privatePage(<MembersPage />)} />
        <Route path="membres/:id" element={privatePage(<PublicProfilePage />)} />
        {/* Fonctionnalités avancées : US07, US08, US11 */}
        <Route path="mot-de-passe-oublie" element={<ForgotPasswordPage />} />
        <Route path="reinitialiser/:uid/:token" element={<ResetPasswordPage />} />
        <Route path="verifier-email/:token" element={<VerifyEmailPage />} />
        <Route path="profil/preferences" element={membre(privatePage(<PreferencesPage />))} />
        <Route path="favoris" element={membre(privatePage(<FavorisPage />))} />
        <Route path="alertes" element={membre(privatePage(<AlertesPage />))} />
        {/* Module « Messagerie » */}
        <Route path="messages" element={membre(privatePage(<MessagesPage />))} />
        <Route path="messages/:id" element={membre(privatePage(<MessagesPage />))} />
        {/* Module « Gestion des avis » */}
        <Route path="avis" element={<AvisPage />} />
        {/* Modules « Gestion des annonces » et « Gestion des réservations » */}
        <Route path="annonces" element={membre(<AnnoncesPage />)} />
        <Route path="annonces/publier" element={membre(privatePage(<AnnonceFormPage />))} />
        <Route path="annonces/:id/modifier" element={membre(privatePage(<AnnonceFormPage mode="edit" />))} />
        <Route path="annonces/:id" element={membre(<AnnoncePage />)} />
        <Route path="annonces/:id/statistiques" element={privatePage(<StatistiquesAnnoncePage />)} />
        <Route path="mes-statistiques" element={membre(privatePage(<MesStatistiquesPage />))} />
        {/* Espace administrateur (comptes staff) */}
        <Route path="administration" element={<AdminPage />}>
          <Route index element={<Dashboard />} />
          <Route path="signalements" element={<Signalements />} />
          <Route path="avis" element={<AvisSuspects />} />
          <Route path="messages" element={<MessagesSignales />} />
          <Route path="utilisateurs" element={<Utilisateurs />} />
          <Route path="annonces" element={<StatistiquesAnnonces />} />
          <Route path="prevision" element={<PrevisionDemande />} />
        </Route>
        <Route path="reservations" element={membre(privatePage(<MesReservationsPage />))} />

        {/* Les autres modules ajoutent leurs routes ici (annonces, réservations, avis, messagerie). */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
