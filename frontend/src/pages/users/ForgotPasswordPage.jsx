import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api/client'
import AuthCote from '../../components/AuthCote'
import { useT } from '../../i18n'
import Field from '../../components/Field'

/** US08 — Mot de passe oublié : un lien de réinitialisation est envoyé par email. */
export default function ForgotPasswordPage() {
  const t = useT()
  const [email, setEmail] = useState('')
  const [reponse, setReponse] = useState(null)
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)

  async function onSubmit(e) {
    e.preventDefault()
    setBusy(true); setErrors({})
    try { setReponse(await api('/auth/mot-de-passe-oublie/', { method: 'POST', body: { email } })) }
    catch (err) { setErrors(err.fields) } finally { setBusy(false) }
  }

  return (
    <div className="auth">
      <AuthCote humeur={{ message: t('Clé perdue ? On vous en refait une.') }} mur="rose" couleur="turquoise" graine={7} />
      <div className="auth-main"><div className="box">
        <h1>Mot de passe oublié</h1>
        {reponse ? (
          <>
            <div className="alert info">{reponse.detail}</div>
            <p className="muted small">Pensez à regarder dans les courriers indésirables. Le lien ne sert qu'une fois.</p>
            {reponse.dev_link && <a className="devlink" href={reponse.dev_link}>Mode développement : {reponse.dev_link}</a>}
            <p style={{ marginTop: 16 }}><Link to="/connexion">Retour à la connexion</Link></p>
          </>
        ) : (
          <>
            <p className="muted">Indiquez l'adresse de votre compte : nous vous envoyons un lien pour choisir un nouveau mot de passe.</p>
            <form onSubmit={onSubmit}>
              <Field label="Email" name="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} errors={errors} required autoFocus />
              <button className="btn block" disabled={busy}>{busy ? 'Envoi…' : 'Recevoir le lien'}</button>
            </form>
            <p className="small" style={{ marginTop: 14 }}><Link className="muted" to="/connexion">Retour à la connexion</Link></p>
          </>
        )}
      </div></div>
    </div>
  )
}
