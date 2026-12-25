import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { api } from '../../api/client'
import { useAuth } from '../../auth/AuthContext'
import DatePicker from '../../components/DatePicker'
import Field from '../../components/Field'
import { useToast } from '../../components/Toast'
import { dt, nbJours } from './format'
import { confettisDepuis } from '../../components/confettis'
import { useT } from '../../i18n'

/** US21 — Demander la réservation d'un objet pour une période. Le prix est affiché avant l'envoi. */
export default function ReservationForm({ annonce }) {
  const { user } = useAuth()
  const notify = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const t = useT()
  const [form, setForm] = useState({ date_debut: '', date_fin: '', message: '' })
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const set = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  if (!user) {
    return (
      <div className="plaque-resa">
        <h3>{t('Réserver cet objet')}</h3>
        <p className="muted small">{t('Connectez-vous pour envoyer une demande de réservation.')}</p>
        <Link className="btn block" to="/connexion" state={{ from: location.pathname }}>{t('Se connecter')}</Link>
      </div>
    )
  }
  if (user.id === annonce.proprietaire.id) {
    return <div className="plaque-resa"><h3>{t("C'est votre annonce")}</h3><p className="muted small" style={{ margin: 0 }}>{t('Les demandes reçues sont dans')} <Link to="/reservations?vue=recues">{t('Mes réservations')}</Link>.</p></div>
  }

  const jours = nbJours(form.date_debut, form.date_fin)

  async function onSubmit(e) {
    e.preventDefault()
    const bouton = e.currentTarget.querySelector('button.btn')
    setBusy(true); setErrors({})
    try {
      await api('/reservations/', { method: 'POST', body: { annonce_id: annonce.id, ...form } })
      notify(t('Demande envoyée au propriétaire.'))
      confettisDepuis(bouton) // un grand moment : la première demande pour cet objet
      navigate('/reservations')
    } catch (err) {
      setErrors(Object.keys(err.fields).length ? err.fields : { non_field_errors: [err.message] })
    } finally { setBusy(false) }
  }

  return (
    <form className="plaque-resa" onSubmit={onSubmit} noValidate>
      <h3>{t('Réserver cet objet')}</h3>
      {errors.non_field_errors && <div className="alert">{errors.non_field_errors.map((m) => t(m)).join(' ')}</div>}
      {errors.annonce_id && <div className="alert">{errors.annonce_id.map((m) => t(m)).join(' ')}</div>}
      {errors.detail && <div className="alert">{t(errors.detail)}</div>}
      <DatePicker
        debut={form.date_debut}
        fin={form.date_fin}
        onChange={(dates) => setForm((f) => ({ ...f, ...dates }))}
        indisponibles={[...(annonce.periodes_reservees || []), ...(annonce.periodes_bloquees || [])]}
        errors={errors}
      />
      <Field label={t('Message au propriétaire')} name="message" as="textarea" rows={3} maxLength={1000} value={form.message} onChange={set} errors={errors}
        placeholder={t("À quoi va servir l'objet, heure de retrait souhaitée…")} />
      {jours > 0 && (
        <div className="recap">
          <div className="row"><span>{dt(annonce.prix_jour)} × {jours > 1 ? t('{n} jours', { n: jours }) : t('1 jour')}</span><span>{dt(annonce.prix_jour * jours)}</span></div>
          <div className="row muted"><span>{t('Caution (rendue au retour)')}</span><span>{dt(annonce.caution)}</span></div>
          <div className="row total"><span>{t('Total de la location')}</span><span>{dt(annonce.prix_jour * jours)}</span></div>
        </div>
      )}
      <button className="btn block" disabled={busy || !form.date_debut || !form.date_fin}>{busy ? t('Envoi…') : t('Envoyer la demande')}</button>
      <p className="muted small" style={{ margin: '10px 0 0' }}>{t("Rien n'est payé maintenant : le propriétaire doit d'abord accepter.")}</p>
    </form>
  )
}
