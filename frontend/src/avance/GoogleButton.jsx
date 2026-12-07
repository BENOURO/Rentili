import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api, tokens } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import { useToast } from '../components/Toast'

/** US10 — « Continuer avec Google ». Affiché seulement si GOOGLE_CLIENT_ID est configuré côté serveur. */
export default function GoogleButton({ redirect = '/' }) {
  const { setUser } = useAuth()
  const notify = useToast()
  const navigate = useNavigate()
  const slot = useRef(null)
  const [clientId, setClientId] = useState(null)

  useEffect(() => { api('/auth/google/config/').then((d) => setClientId(d.client_id)).catch(() => {}) }, [])

  useEffect(() => {
    if (!clientId) return
    const init = () => {
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: async ({ credential }) => {
          try {
            const data = await api('/auth/google/', { method: 'POST', body: { credential } })
            tokens.save(data); setUser(data.user)
            notify(data.cree ? `Bienvenue sur RENTILI, ${data.user.first_name} !` : `Bon retour, ${data.user.first_name} !`)
            navigate(redirect, { replace: true })
          } catch (err) { notify(err.message, 'error') }
        },
      })
      window.google.accounts.id.renderButton(slot.current, { theme: 'outline', size: 'large', text: 'continue_with', locale: 'fr', width: 320 })
    }
    if (window.google?.accounts) { init(); return }
    const s = document.createElement('script')
    s.src = 'https://accounts.google.com/gsi/client'
    s.async = true
    s.onload = init
    document.head.appendChild(s)
  }, [clientId, navigate, notify, redirect, setUser])

  if (!clientId) return null
  return <><div className="or">ou</div><div className="google-slot" ref={slot} /></>
}
