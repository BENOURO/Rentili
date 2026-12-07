import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../../api/client'
import ContactButton from '../messaging/ContactButton'
import { dt } from './format'
import ReservationForm from './ReservationForm'
import { useAuth } from '../../auth/AuthContext'
import { useToast } from '../../components/Toast'
import './reservations.css'
import '../../avance/avance.css'
import Calendrier from '../../avance/Calendrier'
import SentimentResume from '../../avance/SentimentResume'
import SignalerButton from '../../avance/SignalerButton'
import CoeurFavori from '../../components/CoeurFavori'
import BadgeVerifie from '../../components/BadgeVerifie'
import { SqAnnonce } from '../../components/Squelettes'
import { useT } from '../../i18n'

/** Détail d'un objet et formulaire de demande de réservation (US21). */
export default function AnnoncePage() {
  const { id } = useParams()
  const { user } = useAuth()
  const notify = useToast()
  const navigate = useNavigate()
  const t = useT()
  const [annonce, setAnnonce] = useState(undefined)

  const charger = useCallback(() => api(`/reservations/annonces/${id}/`).then(setAnnonce).catch(() => setAnnonce(null)), [id])
  useEffect(() => { charger() }, [charger])

  if (annonce === undefined) return <SqAnnonce />
  if (annonce === null) return <div className="wrap page"><div className="empty"><h3>{t('Objet introuvable')}</h3><Link to="/annonces">{t('Retour aux objets')}</Link></div></div>

  async function supprimer() {
    if (!window.confirm(t('Archiver cette annonce ? Elle ne sera plus visible publiquement.'))) return
    try {
      await api(`/reservations/annonces/${id}/`, { method: 'DELETE' })
      notify(t('Annonce archivée.'))
      navigate('/annonces')
    } catch (err) {
      notify(err.message)
    }
  }

  const proprietaire = user?.id === annonce.proprietaire.id

  return (
    <div className="wrap page">
      <p className="small"><Link className="muted" to="/annonces">← {t('Tous les objets')}</Link></p>
      <div className="annonce-layout">
        <div className="card">
          {annonce.photos?.length > 0 && <div className="detail-photos">{annonce.photos.map((p, k) => <img key={p.id} src={p.image} alt={annonce.titre} style={k === 0 ? { viewTransitionName: `photo-annonce-${annonce.id}` } : undefined} />)}</div>}
          {annonce.categorie && <span className="tag">{t(annonce.categorie.nom)}</span>}
          <div className="titre-annonce"><h1 style={{ marginTop: 10 }}>{annonce.titre}</h1><CoeurFavori annonce={annonce} grand /></div>
          <p className="muted">{annonce.ville} · {t('proposé par')} {user ? <Link to={`/membres/${annonce.proprietaire.id}`}>{annonce.proprietaire.display_name}</Link> : annonce.proprietaire.display_name}{annonce.proprietaire.verifie && <> <BadgeVerifie /></>}
            {annonce.libre_aujourdhui && <> · <span className="dispo-auj">{t("Disponible aujourd'hui")}</span></>}</p>
          <div className="facts">
            <div className="fact"><span className="muted small">{t('Prix')}</span><b>{dt(annonce.prix_jour)}</b><span className="muted small">{t('par jour')}</span></div>
            <div className="fact"><span className="muted small">{t('Caution')}</span><b>{dt(annonce.caution)}</b><span className="muted small">{t('rendue au retour')}</span></div>
            <div className="fact"><span className="muted small">{t('Ville')}</span><b>{annonce.ville || '—'}</b></div>
          </div>
          {annonce.description && <p className="pre">{annonce.description}</p>}
          <h3>{t('Disponibilités')}</h3>
          <Calendrier annonce={annonce} proprietaire={proprietaire} onChange={charger} />
          <SentimentResume resume={annonce.avis_resume} />
          {annonce.avis_resume?.total > 0 && <p className="small"><Link to={`/avis?annonce=${annonce.id}`}>{t('Lire les avis')}</Link></p>}
          <div style={{ marginTop: 20 }}>
            <ContactButton listingId={annonce.id} listingTitle={annonce.titre} ownerId={annonce.proprietaire.id} />
          </div>
          {!proprietaire && <SignalerButton type="ANNONCE" id={annonce.id} label={t('Signaler cette annonce')} />}
          {proprietaire && <div className="resa-actions" style={{ marginTop: 16 }}>
            <Link className="btn ghost" to={`/annonces/${annonce.id}/modifier`}>{t('Modifier')}</Link>
            <Link className="btn ghost" to={`/annonces/${annonce.id}/statistiques`}>{t('Statistiques ({n} vues)', { n: annonce.vues })}</Link>
            <button className="btn danger" onClick={supprimer}>{t('Supprimer / archiver')}</button>
          </div>}
        </div>
        <ReservationForm annonce={annonce} />
      </div>
    </div>
  )
}
