import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import { useToast } from '../components/Toast'

const MOTIFS = [
  ['FAUX', 'Faux avis ou fausse annonce'],
  ['ARNAQUE', 'Arnaque ou fraude'],
  ['INSULTE', 'Propos insultants ou harcèlement'],
  ['INAPPROPRIE', 'Contenu inapproprié'],
  ['SPAM', 'Spam ou publicité'],
  ['AUTRE', 'Autre'],
]

/** US33 — Signaler un avis, une annonce, un membre ou un message à l'équipe RENTILI. */
export default function SignalerButton({ type, id, label = 'Signaler' }) {
  const { user } = useAuth()
  const notify = useToast()
  const [open, setOpen] = useState(false)
  const [motif, setMotif] = useState('FAUX')
  const [description, setDescription] = useState('')
  const [busy, setBusy] = useState(false)
  const [fait, setFait] = useState(false)

  if (fait) return <span className="small muted">Signalement envoyé, merci.</span>
  if (!user) return <Link className="report-trigger" to="/connexion">{label}</Link>

  async function envoyer(e) {
    e.preventDefault()
    setBusy(true)
    try {
      const r = await api('/administration/signalements/', { method: 'POST', body: { cible_type: type, cible_id: id, motif, description } })
      notify(r.detail); setFait(true)
    } catch (err) {
      const f = err.fields
      notify(f.non_field_errors?.[0] || f.cible_id?.[0] || err.message, 'error')
      setOpen(false)
    } finally { setBusy(false) }
  }

  return (
    <div className="report">
      <button type="button" className="report-trigger" onClick={() => setOpen((o) => !o)}>{label}</button>
      {open && (
        <form className="report-box" onSubmit={envoyer}>
          <div className="field">
            <label htmlFor={`motif-${type}-${id}`}>Motif</label>
            <select id={`motif-${type}-${id}`} className="input" value={motif} onChange={(e) => setMotif(e.target.value)}>
              {MOTIFS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor={`desc-${type}-${id}`}>Précisions (facultatif)</label>
            <textarea id={`desc-${type}-${id}`} className="input" rows={2} maxLength={1000} value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div className="row">
            <button className="btn sm" disabled={busy}>{busy ? 'Envoi…' : 'Envoyer le signalement'}</button>
            <button type="button" className="btn ghost sm" onClick={() => setOpen(false)}>Annuler</button>
          </div>
        </form>
      )}
    </div>
  )
}
