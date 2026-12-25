import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api/client'
import { confettisDepuis } from '../../components/confettis'
import DatePicker from '../../components/DatePicker'
import Field from '../../components/Field'
import { useToast } from '../../components/Toast'
import { dt, periode } from './format'
import StatutBadge from './StatutBadge'
import Avatar from '../../components/Avatar'
import PhotosEtat from './PhotosEtat'
import { CompteRebours, SuiviResa, Tampon } from './SuiviResa'
import { reagirMascotte } from '../../components/evenements'
import { traduire, useT } from '../../i18n'

/** Une réservation, vue par le locataire ou par le propriétaire, avec les actions permises par l'API :
 *  US22 accepter / refuser · US24 annuler · US25 modifier les dates · US26 terminer. */
/** Petite icône au trait (même style que le reste du site), à la place des emojis. */
function Ico({ d, rect = false }) {
  return (
    <svg className="resa-ico" viewBox="0 0 24 24" aria-hidden="true">
      {rect && <rect x="3" y="5" width="18" height="16" rx="2" />}
      <path d={d} />
    </svg>
  )
}

/** Une phrase qui dit tout de suite ce qui se passe ensuite, et qui doit agir. */
function prochaineEtape(resa, proprio) {
  switch (resa.statut) {
    case 'EN_ATTENTE':
      return proprio
        ? { ton: 'action', texte: 'Ce membre attend votre réponse : acceptez ou refusez la demande.' }
        : { ton: 'attente', texte: 'Demande envoyée. Le propriétaire doit encore l\'accepter.' }
    default:
      return null
  }
}

export default function ReservationCard({ resa, onChange }) {
  const t = useT()
  const notify = useToast()
  const [mode, setMode] = useState(null) // null | 'refuser' | 'modifier' | 'annuler'
  const [motif, setMotif] = useState('')
  const [dates, setDates] = useState({ date_debut: resa.date_debut, date_fin: resa.date_fin })
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const [avisStats, setAvisStats] = useState(null)
  const a = resa.actions
  const proprio = resa.role === 'proprietaire'

  useEffect(() => {
    if (resa.statut !== 'TERMINEE') return
    api('/avis/')
      .then((avis) => {
        const selected = Array.isArray(avis)
          ? avis.filter((item) => item.annonce_id === resa.annonce.id)
          : []
        const count = selected.length
        const average = count
          ? selected.reduce((total, item) => total + item.note, 0) / count
          : null
        setAvisStats({ count, average })
      })
      .catch(() => setAvisStats({ count: 0, average: null }))
  }, [resa.statut, resa.annonce.id])

  async function run(path, { body, method = 'POST', ok, fete }, e) {
    const bouton = e?.currentTarget
    setBusy(true); setErrors({})
    try {
      onChange(await api(`/reservations/${resa.id}/${path}`, { method, body }))
      setMode(null)
      notify(ok)
      if (fete) {
        confettisDepuis(bouton) // demande acceptée : on fête ça
        reagirMascotte({ state: 'celebrate', face: 'heart-eyes', message: traduire('Demande acceptée, bravo !') })
      }
      if (path === 'refuser/') reagirMascotte({ state: 'sad', face: 'teary', message: traduire('Dommage… ce sera pour une prochaine fois.') })
    } catch (err) {
      setErrors(Object.keys(err.fields).length ? err.fields : { detail: err.message })
    } finally { setBusy(false) }
  }

  const erreurGlobale = errors.detail || errors.non_field_errors?.join(' ')

  const membre = proprio ? resa.locataire : resa.annonce.proprietaire
  const passee = ['ANNULEE', 'REFUSEE', 'TERMINEE'].includes(resa.statut)
  const prochaine = prochaineEtape(resa, proprio)

  return (
    <article className={`card resa resa-${resa.statut.toLowerCase()}${passee ? ' passee' : ''}`}>
      <Tampon resa={resa} proprio={proprio} />
      <div className="resa-corps">
        <div className="resa-visuel">
          <Link to={`/annonces/${resa.annonce.id}`} className="resa-photo" tabIndex={-1} aria-hidden="true">
            {resa.annonce.photos?.[0]
              ? <img src={resa.annonce.photos[0].image} alt="" loading="lazy" />
              : <span className="resa-photo-vide">{resa.annonce.titre.charAt(0)}</span>}
          </Link>
          <StatutBadge statut={resa.statut} />
        </div>

        <div className="resa-infos">
          <h3 className="resa-titre"><Link to={`/annonces/${resa.annonce.id}`}>{resa.annonce.titre}</Link></h3>
          <div className="resa-membre">
            <Avatar user={membre} size="xs" />
            <span className="small">
              <span className="muted">{proprio ? t('Demandé par') : t('Propriétaire :')}</span>{' '}
              <Link to={`/membres/${membre.id}`}>{membre.display_name}</Link>
            </span>
            <span className="muted small resa-num">n° {resa.id}</span>
          </div>

          <div className="resa-meta">
            <span className="resa-dates"><Ico d="M3 10h18M8 3v4M16 3v4" rect /> {periode(resa.date_debut, resa.date_fin)} <span className="muted">({t('{n} j', { n: resa.nb_jours })})</span></span>
            <span className="resa-prix">
              <b>{dt(resa.prix_total)}</b>
              <span className="muted small"><Ico d="M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5z" /> {t('caution {m}', { m: dt(resa.caution) })}</span>
            </span>
          </div>
        </div>
      </div>


      <div className="resa-suivi">
        <SuiviResa resa={resa} />
        <CompteRebours resa={resa} />
      </div>

      {resa.message && (
        <div className="resa-note resa-message">
          <span className="resa-note-titre">{proprio ? t('Message du locataire') : t('Votre message')}</span>
          « {resa.message} »
        </div>
      )}
      {resa.statut === 'REFUSEE' && resa.motif_refus && <div className="resa-note refus">{t('Motif du refus : {m}', { m: resa.motif_refus })}</div>}
      {resa.statut === 'TERMINEE' && !proprio && (
        <div className="resa-note">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span>{t('Location terminée.')}</span>
            {avisStats && (
              <span className="small" aria-label={`Note moyenne ${avisStats.average ?? 0} sur 5`}>
                <b>{avisStats.average ? avisStats.average.toFixed(1) : '0.0'} / 5</b> ({t('{n} avis', { n: avisStats.count })})
              </span>
            )}
          </div>
          <div className="row" style={{ marginTop: 8 }}>
            <Link
              className="btn sm"
              to={`/avis?reservation=${resa.id}&annonce=${resa.annonce.id}`}
            >
              {t('Donner mon avis')}
            </Link>
            <Link
              className="btn ghost sm"
              to={`/avis?annonce=${resa.annonce.id}`}
            >
              {t('Voir les avis')}
            </Link>
          </div>
        </div>
      )}
      {erreurGlobale && <div className="alert" style={{ margin: 0 }}>{erreurGlobale}</div>}

      {mode === 'refuser' && (
        <form className="resa-form" onSubmit={(e) => { e.preventDefault(); run('refuser/', { body: { motif }, ok: t('Demande refusée.') }) }}>
          <Field label={t('Motif du refus (facultatif)')} name="motif" value={motif} maxLength={300} onChange={(e) => setMotif(e.target.value)} errors={errors}
            placeholder={t('Objet indisponible, en réparation…')} autoFocus />
          <div className="row"><button className="btn danger sm" disabled={busy}>{t('Confirmer le refus')}</button><button type="button" className="btn ghost sm" onClick={() => setMode(null)}>{t('Retour')}</button></div>
        </form>
      )}

      {mode === 'modifier' && (
        <form className="resa-form" onSubmit={(e) => { e.preventDefault(); run('', { method: 'PATCH', body: dates, ok: t('Dates modifiées, prix recalculé.') }) }}>
          <DatePicker debut={dates.date_debut} fin={dates.date_fin} onChange={setDates} errors={errors} />
          <div className="row"><button className="btn sm" disabled={busy}>{t('Enregistrer les dates')}</button><button type="button" className="btn ghost sm" onClick={() => setMode(null)}>{t('Retour')}</button></div>
        </form>
      )}

      {mode === 'annuler' && (
        <div className="resa-form">
          <span>{proprio ? t("Annuler cette réservation ? Le locataire verra qu'elle a été annulée.") : t("Annuler cette réservation ? Le propriétaire verra qu'elle a été annulée.")}</span>
          <div className="row"><button className="btn danger sm" disabled={busy} onClick={() => run('annuler/', { ok: t('Réservation annulée.') })}>{t('Oui, annuler')}</button><button className="btn ghost sm" onClick={() => setMode(null)}>{t('Non')}</button></div>
        </div>
      )}

      {mode === null && prochaine && <p className={`resa-prochaine ${prochaine.ton}`}>{t(prochaine.texte)}</p>}
      {mode === null && (a.accepter || a.refuser || a.modifier || a.annuler || a.terminer) && (
        <div className="resa-actions">
          {a.accepter && <button className="btn sm" disabled={busy} onClick={(e) => run('accepter/', { ok: t('Demande acceptée.'), fete: true }, e)}>{t('Accepter')}</button>}
          {a.refuser && <button className="btn danger sm" onClick={() => setMode('refuser')}>{t('Refuser')}</button>}
          {a.terminer && <button className="btn sm" disabled={busy} onClick={() => run('terminer/', { ok: t('Location marquée comme terminée.') })}>{t('Terminer la location')}</button>}
          {a.modifier && <button className="btn ghost sm" onClick={() => setMode('modifier')}>{t('Modifier les dates')}</button>}
          {a.annuler && <button className="btn ghost sm" onClick={() => setMode('annuler')}>{t('Annuler')}</button>}
        </div>
      )}
      {(resa.statut === 'ACCEPTEE' || resa.statut === 'TERMINEE') && <PhotosEtat reservationId={resa.id} />}
    </article>
  )
}
