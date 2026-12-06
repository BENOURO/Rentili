import { useCallback, useEffect, useState } from 'react'
import { SqLignes } from '../../components/Squelettes'
import { Link, useParams } from 'react-router-dom'
import { api } from '../../api/client'
import { useAuth } from '../../auth/AuthContext'
import Avatar from '../../components/Avatar'
import { useMessaging } from '../../messaging/MessagingContext'
import { Highlight, snippet } from './Highlight'
import Thread from './Thread'
import '../../avance/avance.css'

const when = (iso) => {
  const d = new Date(iso)
  return d.toDateString() === new Date().toDateString()
    ? d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })
}

// US42 : onglets de la boîte de réception (clé = valeur du paramètre ?filter=)
const TABS = [
  { key: '', label: 'Tous' },
  { key: 'unread', label: 'Non lus' },
  { key: 'to_answer', label: 'À répondre' },
  { key: 'waiting', label: 'Sans réponse' },
]
const EMPTY_TAB = {
  unread: ['Aucun message non lu', 'Vous êtes à jour.'],
  to_answer: ['Rien à répondre', 'Vous avez répondu à tous vos interlocuteurs.'],
  waiting: ['Aucune conversation en attente', 'Personne ne vous doit de réponse pour le moment.'],
}

function preview(c, meId, term) {
  if (term && c.match) return <Highlight text={snippet(c.match.body, term)} term={term} />
  const m = c.last_message
  if (!m) return ''
  if (m.is_deleted) return 'Message supprimé'
  return `${m.sender === meId ? 'Vous : ' : ''}${m.body}`
}

/** US38 — Boîte de réception (liste des conversations) + fil de discussion.
 *  US41 — Recherche dans la boîte de réception (annonce, membre, contenu des messages).
 *  US42 — Onglets (non lus, à répondre, sans réponse), non lus en premier, badges de relance. */
export default function MessagesPage() {
  const { id } = useParams()
  const activeId = id ? Number(id) : null
  const { user } = useAuth()
  const { subscribe, connected } = useMessaging()
  const [conversations, setConversations] = useState(null)
  const [query, setQuery] = useState('')
  const [term, setTerm] = useState('')
  const [tab, setTab] = useState('')

  useEffect(() => {
    const t = setTimeout(() => setTerm(query.trim()), 300) // anti-rebond
    return () => clearTimeout(t)
  }, [query])

  const load = useCallback(() => {
    const params = new URLSearchParams()
    if (term) params.set('q', term)
    if (tab) params.set('filter', tab)
    const qs = params.toString()
    return api(`/messaging/conversations/${qs ? `?${qs}` : ''}`)
      .then((d) => setConversations(d.results)).catch(() => setConversations([]))
  }, [term, tab])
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
          <div className="chat-search">
            <input className="input" type="search" value={query} onChange={(e) => setQuery(e.target.value)}
              placeholder="Rechercher (annonce, membre, message)…" aria-label="Rechercher dans mes conversations" />
            <div className="chat-tabs" role="tablist" aria-label="Filtrer mes conversations">
              {TABS.map((t) => (
                <button key={t.key} type="button" role="tab" aria-selected={tab === t.key}
                  className={`chat-tab ${tab === t.key ? 'active' : ''}`} onClick={() => setTab(t.key)}>{t.label}</button>
              ))}
            </div>
          </div>
          {conversations === null && <div style={{ padding: 12 }}><SqLignes n={4} /></div>}
          {conversations?.length === 0 && (term ? (
            <div className="empty" style={{ border: 0 }}>
              <h3>Aucun résultat</h3>
              <p>Aucune conversation ne correspond à « {term} ».</p>
            </div>
          ) : tab ? (
            <div className="empty" style={{ border: 0 }}>
              <h3>{EMPTY_TAB[tab][0]}</h3>
              <p>{EMPTY_TAB[tab][1]}</p>
            </div>
          ) : (
            <div className="empty" style={{ border: 0 }}>
              <h3>Aucune conversation</h3>
              <p>Ouvrez une annonce et cliquez sur « Contacter » pour écrire à son propriétaire.</p>
            </div>
          ))}
          {conversations?.map((c) => (
            <Link key={c.id} to={`/messages/${c.id}`} className={`chat-item ${c.id === activeId ? 'active' : ''} ${c.unread_count ? 'unread' : ''}`}>
              <Avatar user={c.other} size="md" />
              <div className="txt">
                <div className="top"><b>{c.other.display_name}</b><span className="muted small">{when(c.updated_at)}</span></div>
                <div className="listing"><Highlight text={c.listing_title || `Annonce n° ${c.listing_id}`} term={term} /></div>
                <div className="preview">{preview(c, user.id, term)}</div>
                {(c.needs_reply || c.stale) && (
                  <div className="chips">
                    {c.needs_reply && <span className="chip reply">À répondre</span>}
                    {c.stale && <span className="chip stale" title="Votre dernier message est resté sans réponse">Sans réponse depuis 2 jours</span>}
                  </div>
                )}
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