import { useState } from 'react'
import { api } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import { useToast } from '../components/Toast'

/** US07 — Bandeau tant que l'adresse email n'est pas confirmée. */
export default function EmailBanner() {
  const { user } = useAuth()
  const notify = useToast()
  const [lien, setLien] = useState('')
  const [busy, setBusy] = useState(false)
  if (!user || user.email_verified) return null

  async function renvoyer() {
    setBusy(true)
    try {
      const r = await api('/auth/verifier-email/renvoyer/', { method: 'POST' })
      notify(r.detail)
      if (r.dev_link) setLien(r.dev_link)
    } catch (err) { notify(err.message, 'error') } finally { setBusy(false) }
  }

  return (
    <div className="banner">
      <div className="wrap">
        <span>Confirmez votre adresse <b>{user.email}</b> avec le lien reçu par email.</span>
        <button className="link-btn" onClick={renvoyer} disabled={busy}>Renvoyer le lien</button>
        {lien && <a className="devlink" style={{ flexBasis: '100%' }} href={lien}>Mode développement (l'email est affiché dans la console du serveur) : {lien}</a>}
      </div>
    </div>
  )
}
