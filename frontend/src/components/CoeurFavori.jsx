import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { useT } from '../i18n'
import { basculerFavori, chargerFavoris, useFavoris } from './favoris'
import { useToast } from './Toast'
import './CoeurFavori.css'

/** Cœur « mettre de côté » sur une annonce. Visiteur : renvoie vers la connexion. */
export default function CoeurFavori({ annonce, grand = false }) {
  const { user } = useAuth()
  const t = useT()
  const notify = useToast()
  const navigate = useNavigate()
  const favoris = useFavoris()
  const [bat, setBat] = useState(false)
  useEffect(() => { if (user) chargerFavoris() }, [user])
  if (user && annonce.proprietaire?.id === user.id) return null // pas sur ses propres objets
  const actif = favoris.has(annonce.id)

  const clic = async (e) => {
    e.preventDefault(); e.stopPropagation() // la carte est un lien : on ne change pas de page
    if (!user) { navigate('/connexion', { state: { from: `/annonces/${annonce.id}` } }); return }
    if (!actif) { setBat(true); window.setTimeout(() => setBat(false), 600) }
    try {
      const maintenant = await basculerFavori(annonce.id)
      notify(maintenant ? t('Ajouté à vos favoris.') : t('Retiré de vos favoris.'))
    } catch { notify(t("Impossible de modifier vos favoris pour l'instant.")) }
  }
  return (
    <button type="button" className={`coeur${actif ? ' actif' : ''}${bat ? ' bat' : ''}${grand ? ' grand' : ''}`} onClick={clic}
      aria-pressed={actif} aria-label={actif ? t('Retirer « {titre} » des favoris', { titre: annonce.titre }) : t('Ajouter « {titre} » aux favoris', { titre: annonce.titre })}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 8 3.4 4.5 7 4.5c2 0 3.6 1.1 5 2.9 1.4-1.8 3-2.9 5-2.9 3.6 0 5.6 3.5 4.3 6.8-1.8 4.6-9.3 9.2-9.3 9.2z" />
      </svg>
    </button>
  )
}
