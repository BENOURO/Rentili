/*
  Favoris : la liste des identifiants est chargée une fois après la connexion et partagée par tous les cœurs du site.
  Un clic met à jour tout de suite (optimiste) puis le serveur ; en cas d'échec, on revient en arrière.
*/
import { useSyncExternalStore } from 'react'
import { api } from '../api/client'

let ids = new Set()
let charge = null
let pret = false // la liste a-t-elle été chargée depuis le serveur ?
export const favorisPrets = () => pret
const abonnes = new Set()
const prevenir = () => abonnes.forEach((f) => f())

export function chargerFavoris(force = false) {
  if (!charge || force) {
    charge = api('/reservations/favoris/ids/')
      .then((l) => { ids = new Set(l); pret = true; prevenir() })
      .catch(() => { charge = null })
  }
  return charge
}
export function viderFavoris() { ids = new Set(); charge = null; pret = false; prevenir() }

export async function basculerFavori(id) {
  const etait = ids.has(id)
  ids = new Set(ids); if (etait) ids.delete(id); else ids.add(id)
  prevenir()
  try {
    await api(`/reservations/annonces/${id}/favori/`, { method: etait ? 'DELETE' : 'POST' })
    return !etait
  } catch (e) {
    ids = new Set(ids); if (etait) ids.add(id); else ids.delete(id)
    prevenir()
    throw e
  }
}

const abonner = (f) => { abonnes.add(f); return () => abonnes.delete(f) }
const lire = () => ids
export const useFavoris = () => useSyncExternalStore(abonner, lire, lire)
