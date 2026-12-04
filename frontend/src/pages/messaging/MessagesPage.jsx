import { useCallback, useEffect, useState } from 'react'
import { SqLignes } from '../../components/Squelettes'
import { Link, useParams } from 'react-router-dom'
import { api } from '../../api/client'
import { useAuth } from '../../auth/AuthContext'
import Avatar from '../../components/Avatar'
import { useMessaging } from '../../messaging/MessagingContext'
import Thread from './Thread'
import '../../avance/avance.css'

function Surligne({ texte, q }) {
  const i = texte.toLowerCase().indexOf(q.toLowerCase())
  if (i < 0) return texte
  return <>{texte.slice(Math.max(0, i - 40), i)}<mark>{texte.slice(i, i + q.length)}</mark>{texte.slice(i + q.length, i + q.length + 60)}</>
}

/** US42 — Rechercher un mot dans toutes mes conversations. */
function Recherche() {
  const [q, setQ] = useState('')
  const [res, setRes] = useState(null)
  useEffect(() => {
    if (q.trim().length < 2) { const t = setTimeout(() => setRes(null), 0); return () => clearTimeout(t) }
    const t = setTimeout(() => api(`/messaging/search/?q=${encodeURIComponent(q.trim())}`).then((d) => setRes(d.results)), 300)
    return () => clearTimeout(t)
  }, [q])
  return (
    <>
      <div style={{ padding: '0 18px 12px' }}>
        <input className="input" type="search" placeholder="Rechercher dans mes messages" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {res && (
        <div className="search-results">
          {res.length === 0 ? <p className="small muted" style={{ padding: '0 18px' }}>Aucun message ne contient « {q} ».</p>
            : res.map((r) => (
              <Link key={r.message.id} to={`/messages/${r.conversation}`} onClick={() => setQ('')}>
                <b>{r.other}</b> <span className="muted small">· {r.listing_title}</span>
                <div className="small"><Surligne texte={r.message.body} q={q.trim()} /></div>
              </Link>))}
        </div>
      )}
    </>
  )
}

const when = (iso) => {
  const d = new Date(iso)
  return d.toDateString() === new Date().toDateString()
    ? d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })
}

function preview(c, meId) {
  const m = c.last_message
  if (!m) return ''
  if (m.is_deleted) return 'Message supprimé'
  return `${m.sender === meId ? 'Vous : ' : ''}${m.body}`
}

/** US38 — Boîte de réception (liste des conversations) + fil de discussion. */
export default function MessagesPage() {
  const { id } = useParams()
  const activeId = id ? Number(id) : null
  const { user } = useAuth()
  const { subscribe, connected } = useMessaging()
  const [conversations, setConversations] = useState(null)

  const load = useCallback(() => api('/messaging/conversations/').then((d) => setConversations(d.results)).catch(() => setConversations([])), [])
  useEffect(() => { load() }, [load])
  useEffect(() => subscribe(load), [subscribe, load])

  return (
    <div className="wrap page">
      <div className={`chat ${activeId ? 'has-active' : ''}`}>
        <aside className="chat-list">
          <div className="chat-list-head">
            <h2>Messages</h2>
            <span className={`live ${connected ? 'on' : ''}`}>{connected ? 'En direct' : 'Reconnexion…'}</span>
          </div>
          <Recherche />
          {conversations === null && <div style={{ padding: 12 }}><SqLignes n={4} /></div>}
          {conversations?.length === 0 && (
            <div className="empty" style={{ border: 0 }}>
              <h3>Aucune conversation</h3>
              <p>Ouvrez une annonce et cliquez sur « Contacter » pour écrire à son propriétaire.</p>
            </div>
          )}
          {conversations?.map((c) => (
            <Link key={c.id} to={`/messages/${c.id}`} className={`chat-item ${c.id === activeId ? 'active' : ''} ${c.unread_count ? 'unread' : ''}`}>
              <Avatar user={c.other} size="md" />
              <div className="txt">
                <div className="top"><b>{c.other.display_name}</b><span className="muted small">{when(c.updated_at)}</span></div>
                <div className="listing">{c.listing_title || `Annonce n° ${c.listing_id}`}</div>
                <div className="preview">{preview(c, user.id)}</div>
              </div>
              {c.unread_count > 0 && <span className="badge">{c.unread_count}</span>}
            </Link>
          ))}
        </aside>
        <section className="chat-thread">
          {activeId ? <Thread key={activeId} conversationId={activeId} me={user} />
            : <div className="chat-empty"><div><h3>Vos échanges</h3><p>Choisissez une conversation pour afficher les messages.</p></div></div>}
        </section>
      </div>
    </div>
  )
}