import { useState } from 'react'
import SignalerButton from '../../avance/SignalerButton'

const hhmm = (iso) => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })

/** Une bulle du fil de discussion. Ses propres messages peuvent être modifiés (US39) ou supprimés (US40).
 *  US41 : `id` pour le défilement depuis les résultats de recherche, `highlighted` pour la surbrillance. */
export default function MessageBubble({ message, mine, highlighted, onEdit, onDelete, nouveau = false }) {
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState(message.body)
  const [busy, setBusy] = useState(false)

  async function save() {
    const next = text.trim()
    if (!next || busy) return
    if (next === message.body) { setEditing(false); return }
    setBusy(true)
    const ok = await onEdit(message.id, next)
    setBusy(false)
    if (ok) setEditing(false)
  }

  return (
    <div id={`msg-${message.id}`} className={`bubble-row ${mine ? 'mine' : ''} ${highlighted ? 'hit' : ''}${nouveau ? ' nouveau' : ''}`}>
      {editing ? (
        <div className="edit-box">
          <textarea className="input" rows={3} value={text} maxLength={2000} autoFocus onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Escape') setEditing(false) }} />
          <div className="row">
            <button className="btn ghost sm" onClick={() => { setText(message.body); setEditing(false) }}>Annuler</button>
            <button className="btn sm" onClick={save} disabled={busy || !text.trim()}>Enregistrer</button>
          </div>
        </div>
      ) : (
        <div className={`bubble ${message.is_deleted ? 'deleted' : ''}`}>{message.is_deleted ? 'Message supprimé' : message.body}</div>
      )}
      {message.signale && !message.is_deleted && <div className="flag-note">Coordonnées masquées automatiquement par RENTILI</div>}
      <div className="bubble-meta">
        <span>{hhmm(message.created_at)}</span>
        {message.edited_at && !message.is_deleted && <span>modifié</span>}
        {mine && !message.is_deleted && (
          <span className={`ticks ${message.read_at ? 'read' : ''}`} title={message.read_at ? 'Lu' : 'Envoyé'} role="img" aria-label={message.read_at ? 'Lu' : 'Envoyé'}>
            <svg viewBox="0 0 22 12" aria-hidden="true">
              <path className="tick-1" d="M1 6.5l3.5 3.5L11 2.5" pathLength="1" />
              <path className="tick-2" d="M8.5 9.6l.9.9L16 3" pathLength="1" />
            </svg>
          </span>
        )}
        {mine && !message.is_deleted && !editing && (
          <span className="bubble-actions">
            <button className="link-btn" onClick={() => { setText(message.body); setEditing(true) }}>Modifier</button>
            <button className="link-btn" onClick={() => onDelete(message.id)}>Supprimer</button>
          </span>
        )}
        {!mine && !message.is_deleted && <span className="bubble-actions"><SignalerButton type="MESSAGE" id={message.id} /></span>}
      </div>
    </div>
  )
}