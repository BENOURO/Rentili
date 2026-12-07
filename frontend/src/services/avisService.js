import { api } from '../api/client'

function mapAvis(avis) {
  return {
    id: avis.idAvis,
    utilisateur_id: avis.utilisateur_id,
    annonce_id: avis.annonce_id,
    reservation_id: avis.reservation_id,
    item: avis.annonce_titre ?? `Annonce ${avis.annonce_id}`,
    owner: avis.proprietaire_name ?? `Propriétaire ${avis.annonce_id}`,
    rating: avis.note,
    sentiment: avis.sentiment,
    statut: avis.statut,
    comment: avis.commentaire,
    date: new Intl.DateTimeFormat('fr-FR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(new Date(avis.dateAvis)),
  }
}

export async function getAvis() {
  // avec le jeton quand on est connecté : l'auteur voit aussi ses avis en attente de modération
  const data = await api('/avis/')
  return data.map(mapAvis)
}

export async function getEligibleAvis() {
  return api('/avis/eligible/')
}

export async function createAvis(payload) {
  return api('/avis/', { method: 'POST', body: payload })
}

export async function updateAvis(id, payload) {
  return api(`/avis/${id}/`, { method: 'PATCH', body: payload })
}

export async function deleteAvis(id) {
  return api(`/avis/${id}/`, { method: 'DELETE' })
}
