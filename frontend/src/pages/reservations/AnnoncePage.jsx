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
import Avatar from '../../components/Avatar'
import { porteCategorie, styleCouleur } from '../../components/porte/couleurs'
import { useT } from '../../i18n'

/** Note la hauteur de la colonne : plus haute que l'écran, elle défile jusqu'à son bouton au lieu de rester coupée (reservations.css). */
const noterHauteur = (el) => {
  const ro = new ResizeObserver(() => el.style.setProperty('--haut-colonne', `${el.offsetHeight}px`))
  ro.observe(el)
  return () => ro.disconnect()
}

/** Détail d'un objet et formulaire de demande de réservation (US21). */
export default function AnnoncePage() {
  const { id } = useParams()
  const { user } = useAuth()
  const notify = useToast()
  const navigate = useNavigate()
  const t = useT()
  const [annonce, setAnnonce] = useState(undefined)
  const [vue, setVue] = useState(0) // la photo affichée en grand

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

  const photos = annonce.photos || []
  const grande = photos[Math.min(vue, photos.length - 1)]
  const { proprietaire: hote } = annonce

  return (
    <div className="wrap page page-objet" style={styleCouleur(porteCategorie(annonce.categorie?.nom).couleur)}>
      <div className="annonce-layout">
        <div className="annonce-vue">
          {/* la photo dans l'embrasure, sur un mur de la couleur de sa catégorie */}
          <div className="vitrine">
            <Link className="vitrine-retour" to="/annonces">{t('Tous les objets')}</Link>
            <div className="vitrine-arche" data-arrivee={`photo-annonce-${annonce.id}`} style={vue === 0 && grande ? { viewTransitionName: `photo-annonce-${annonce.id}` } : undefined}>
              {grande ? <img key={grande.id} src={grande.image} alt={annonce.titre} /> : <span className="vitrine-vide">{annonce.titre[0]}</span>}
            </div>
            <CoeurFavori annonce={annonce} grand />
          </div>
          {photos.length > 1 && (
            <div className="vitrine-vignettes" role="group" aria-label={t('Photos')}>
              {photos.map((p, k) => <button key={p.id} type="button" aria-pressed={k === vue} aria-label={t('Photo {n}', { n: k + 1 })} onClick={() => setVue(k)}><img src={p.image} alt="" /></button>)}
            </div>
          )}
        </div>

        <div className="annonce-cote" ref={noterHauteur}>
          {annonce.categorie && <Link className="annonce-categorie" to={`/annonces?categorie=${annonce.categorie.id}`}>{t(annonce.categorie.nom)}</Link>}
          <h1>{annonce.titre}</h1>
          <div className="annonce-hote">
            <Avatar user={hote} />
            <span>
              {t('Chez')} {user ? <Link to={`/membres/${hote.id}`}>{hote.display_name}</Link> : <b>{hote.display_name}</b>}{hote.verifie && <> <BadgeVerifie /></>}
              <small>{annonce.ville}{annonce.libre_aujourdhui && <span className="seuil-etat libre">{t("Libre aujourd'hui")}</span>}</small>
            </span>
          </div>
          <div className="annonce-prix">
            <span className="prix">{dt(annonce.prix_jour)} <small>{t('par jour')}</small></span>
            <span>{t('Caution de {m}, rendue au retour', { m: dt(annonce.caution) })}</span>
          </div>
          <ReservationForm annonce={annonce} />
          <div className="annonce-contact"><ContactButton listingId={annonce.id} listingTitle={annonce.titre} ownerId={hote.id} /></div>
          {proprietaire && <div className="resa-actions">
            <Link className="btn ghost" to={`/annonces/${annonce.id}/modifier`}>{t('Modifier')}</Link>
            <Link className="btn ghost" to={`/annonces/${annonce.id}/statistiques`}>{t('Statistiques ({n} vues)', { n: annonce.vues })}</Link>
            <button className="btn danger" onClick={supprimer}>{t('Supprimer / archiver')}</button>
          </div>}
        </div>

        <div className="annonce-details">
          {annonce.description && <section><h2>{t("L'objet")}</h2><p className="pre">{annonce.description}</p></section>}
          <section><h2>{t('Disponibilités')}</h2><Calendrier annonce={annonce} proprietaire={proprietaire} onChange={charger} /></section>
          {annonce.avis_resume?.total > 0 && (
            <section>
              <SentimentResume resume={annonce.avis_resume} />
              <p><Link to={`/avis?annonce=${annonce.id}`}>{t('Lire les avis')}</Link></p>
            </section>
          )}
          {!proprietaire && <SignalerButton type="ANNONCE" id={annonce.id} label={t('Signaler cette annonce')} />}
        </div>
      </div>
    </div>
  )
}
