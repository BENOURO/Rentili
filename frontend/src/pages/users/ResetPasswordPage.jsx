import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../../api/client'
import AuthCote from '../../components/AuthCote'
import { useT } from '../../i18n'
import Field from '../../components/Field'
import { useToast } from '../../components/Toast'

/** US08 — Choisir un nouveau mot de passe depuis le lien reçu par email. */
export default function ResetPasswordPage() {
  const t = useT()
  const { uid, token } = useParams()
  const notify = useToast()
  const navigate = useNavigate()
  const [form, setForm] = useState({ password: '', confirm: '' })
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function onSubmit(e) {
    e.preventDefault()
    if (form.password !== form.confirm) { setErrors({ confirm: ['Les deux mots de passe ne sont pas identiques.'] }); return }
    setBusy(true); setErrors({}); setError('')
    try {
      const r = await api('/auth/reinitialiser/', { method: 'POST', body: { uid, token, password: form.password } })
      notify(r.detail)
      navigate('/connexion', { replace: true })
    } catch (err) {
      if (err.fields.password) setErrors(err.fields)
      else setError(err.message)
    } finally { setBusy(false) }
  }
  const set = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  return (
    <div className="auth">
      <AuthCote humeur={{ message: t('Votre nouvelle clé est presque prête.') }} mur="rose" couleur="turquoise" graine={7} />
      <div className="auth-main"><div className="box">
        <h1>Nouveau mot de passe</h1>
        <form onSubmit={onSubmit}>
          {error && <div className="alert">{error} <Link to="/mot-de-passe-oublie">Refaire une demande</Link></div>}
          <Field label="Nouveau mot de passe" name="password" type="password" value={form.password} onChange={set} errors={errors} required autoFocus
            help="8 caractères minimum, pas uniquement des chiffres." />
          <Field label="Confirmation" name="confirm" type="password" value={form.confirm} onChange={set} errors={errors} required />
          <button className="btn block" disabled={busy}>{busy ? 'Enregistrement…' : 'Enregistrer'}</button>
        </form>
      </div></div>
    </div>
  )
}
