import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../../api/client'
import { useAuth } from '../../auth/AuthContext'

/** US07 — Page ouverte depuis le lien de confirmation reçu par email. */
export default function VerifyEmailPage() {
  const { token } = useParams()
  const { user, setUser } = useAuth()
  const [etat, setEtat] = useState({ ok: null, message: 'Vérification en cours…' })
  const fait = useRef(false)

  useEffect(() => {
    if (fait.current) return
    fait.current = true
    api('/auth/verifier-email/', { method: 'POST', body: { token } })
      .then((r) => setEtat({ ok: true, message: r.detail }))
      .catch((err) => setEtat({ ok: false, message: err.message }))
  }, [token])

  useEffect(() => {
    if (etat.ok && user && !user.email_verified) setUser({ ...user, email_verified: true })
  }, [etat.ok, user, setUser])

  return (
    <div className="wrap page narrow">
      <div className="card" style={{ textAlign: 'center', padding: 34 }}>
        <h1>{etat.ok === null ? 'Un instant…' : etat.ok ? 'Adresse confirmée' : 'Lien non valide'}</h1>
        <p className="muted">{etat.message}</p>
        {etat.ok !== null && <Link className="btn" to={user ? '/profil' : '/connexion'}>{user ? 'Aller à mon profil' : 'Se connecter'}</Link>}
      </div>
    </div>
  )
}
