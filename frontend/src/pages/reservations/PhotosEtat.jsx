import { useEffect, useRef, useState } from 'react'
import { api } from '../../api/client'
import { useAuth } from '../../auth/AuthContext'
import { useT } from '../../i18n'

/**
 * Photos de l'état de l'objet, au départ et au retour. Locataire et propriétaire les voient toutes ;
 * en cas de désaccord sur la caution, chacun a sa preuve. Sur téléphone, le bouton ouvre directement l'appareil photo.
 */
export default function PhotosEtat({ reservationId }) {
  const { user } = useAuth()
  const t = useT()
  const [ouvert, setOuvert] = useState(false)
  const [photos, setPhotos] = useState(null)
  const [envoi, setEnvoi] = useState(null)
  const [erreur, setErreur] = useState('')
  const champs = { DEPART: useRef(null), RETOUR: useRef(null) }

  useEffect(() => {
    if (!ouvert || photos) return
    api(`/reservations/${reservationId}/photos-etat/`).then(setPhotos).catch(() => setPhotos([]))
  }, [ouvert, photos, reservationId])

  async function ajouter(moment, fichier) {
    if (!fichier) return
    const form = new FormData()
    form.append('moment', moment)
    form.append('image', fichier)
    setEnvoi(moment); setErreur('')
    try {
      const p = await api(`/reservations/${reservationId}/photos-etat/`, { method: 'POST', body: form })
      setPhotos((l) => [...(l || []), p])
    } catch (err) {
      const d = err?.data
      const premier = d && Object.values(d).flat().find((v) => typeof v === 'string')
      setErreur(premier ? t(premier) : t("La photo n'a pas pu être envoyée."))
    } finally {
      setEnvoi(null)
      if (champs[moment].current) champs[moment].current.value = ''
    }
  }
  async function retirer(p) {
    await api(`/reservations/photos-etat/${p.id}/`, { method: 'DELETE' })
    setPhotos((l) => l.filter((x) => x.id !== p.id))
  }

  const colonne = (moment, titre, aide) => {
    const liste = (photos || []).filter((p) => p.moment === moment)
    return (
      <div className="etat-colonne">
        <h4>{titre}</h4>
        <p className="muted small">{aide}</p>
        <div className="etat-grille">
          {liste.map((p) => (
            <figure key={p.id} className="etat-photo">
              <a href={p.image} target="_blank" rel="noreferrer"><img src={p.image} alt={`${titre} — ${p.auteur.display_name}`} loading="lazy" /></a>
              <figcaption>{p.auteur.initials}</figcaption>
              {p.auteur.id === user?.id && (
                <button type="button" onClick={() => retirer(p)} aria-label={t('Retirer cette photo')}>×</button>
              )}
            </figure>
          ))}
          <label className={`etat-ajout${envoi === moment ? ' envoi' : ''}`}>
            <input ref={champs[moment]} type="file" accept="image/*" capture="environment" disabled={!!envoi}
              onChange={(e) => ajouter(moment, e.target.files?.[0])} />
            <span aria-hidden="true">{envoi === moment ? '…' : '+'}</span>
            <small>{envoi === moment ? t('Envoi…') : t('Photo')}</small>
          </label>
        </div>
      </div>
    )
  }

  return (
    <div className="etat">
      <button type="button" className="etat-bouton" aria-expanded={ouvert} onClick={() => setOuvert((o) => !o)}>
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" />
        </svg>
        {t("Photos de l'état")}{photos?.length ? ` (${photos.length})` : ''}
        <span className="etat-chevron" aria-hidden="true">{ouvert ? '▴' : '▾'}</span>
      </button>
      {ouvert && (
        <div className="etat-corps">
          {photos === null ? <p className="muted small">{t('Chargement…')}</p> : (
            <div className="etat-colonnes">
              {colonne('DEPART', t('Au départ'), t("Photographiez l'objet au moment de la remise."))}
              {colonne('RETOUR', t('Au retour'), t("Et de nouveau quand il revient : la caution se règle plus sereinement."))}
            </div>
          )}
          {erreur && <p className="err" role="alert">{erreur}</p>}
        </div>
      )}
    </div>
  )
}
