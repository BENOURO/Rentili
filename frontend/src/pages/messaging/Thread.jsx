import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api/client'
import Avatar from '../../components/Avatar'
import { useToast } from '../../components/Toast'
import { jouerEnvoi } from '../../components/son'
import { useMessaging } from '../../messaging/MessagingContext'
import { Highlight, snippet } from './Highlight'
import MessageBubble from './MessageBubble'

// US43 — aperçu côté navigateur ; la vraie modération est faite par le serveur
const RISQUES = [
  [/(?:\+?216[\s.-]?)?(?:\d[\s.-]?){7}\d/, 'numéro de téléphone'],
  [/[\w.+-]+@[\w-]+\.[\w.-]+/, 'adresse email'],
  [/https?:\/\/|www\./i, 'lien'],
  [/whats\s?app|viber|telegram|virement|western union|paypal|d17|flouci/i, 'paiement ou contact hors RENTILI'],
]
const risques = (t) => RISQUES.filter(([re]) => re.test(t)).map(([, l]) => l)

const upsert = (list, m) => (!list ? list : list.some((x) => x.id === m.id) ? list.map((x) => (x.id === m.id ? m : x)) : [...list, m])
const dayLabel = (iso) => new Date(iso).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })

/** US38 — Fil de discussion d'une conversation, mis à jour en temps réel.
 *  US41 — Recherche dans la conversation avec saut vers le message trouvé. */
export default function Thread({ conversationId, me }) {
  const notify = useToast()
  const { subscribe } = useMessaging()
  const [conv, setConv] = useState(null)
  const [messages, setMessages] = useState(null)
  const [hasMore, setHasMore] = useState(false)
  const [missing, setMissing] = useState(false)
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [searching, setSearching] = useState(false)
  const [q, setQ] = useState('')
  const [found, setFound] = useState(null)
  const [hit, setHit] = useState(null)
  const term = q.trim()
  const body = useRef(null)
  const skipScroll = useRef(false)
  const [anciens, setAnciens] = useState(null) // messages déjà là à l'ouverture : seuls les nouveaux « pop »
  const bouton = useRef(null)
  const [autreEcrit, setAutreEcrit] = useState(false)
  const finEcrit = useRef(0)
  const dernierSignal = useRef(0)
  const base = `/messaging/conversations/${conversationId}`

  const markRead = useCallback(() => api(`${base}/read/`, { method: 'POST' }).catch(() => {}), [base])

  useEffect(() => {
    Promise.all([api(`${base}/`), api(`${base}/messages/`)])
      .then(([c, m]) => { setAnciens(new Set(m.results.map((x) => x.id))); setConv(c); setMessages(m.results); setHasMore(m.has_more); markRead() })
      .catch(() => setMissing(true))
  }, [base, markRead])

  useEffect(() => subscribe((evt) => {
    if (evt.conversation !== conversationId) return
    if (evt.event === 'typing') {
      if (evt.user === me.id) return
      setAutreEcrit(true)
      window.clearTimeout(finEcrit.current)
      finEcrit.current = window.setTimeout(() => setAutreEcrit(false), 4000)
      return
    }
    if (evt.event === 'message.created' && evt.message?.sender !== me.id) { window.clearTimeout(finEcrit.current); setAutreEcrit(false) }
    if (evt.event === 'messages.read') {
      setMessages((l) => l && l.map((m) => (evt.message_ids.includes(m.id) ? { ...m, read_at: evt.read_at } : m)))
    } else if (evt.message) {
      setMessages((l) => upsert(l, evt.message))
      if (evt.event === 'message.created' && evt.message.sender !== me.id) markRead()
    }
  }), [subscribe, conversationId, me.id, markRead])

  useEffect(() => {
    if (skipScroll.current) { skipScroll.current = false; return }
    if (body.current) body.current.scrollTop = body.current.scrollHeight
  }, [messages?.length, autreEcrit])
  useEffect(() => () => window.clearTimeout(finEcrit.current), [])

  /** « en train d'écrire » : prévient l'autre au plus toutes les 3 s pendant la saisie. */
  function ecrire(texte) {
    setDraft(texte)
    const maintenant = Date.now()
    if (texte.trim() && maintenant - dernierSignal.current > 3000) {
      dernierSignal.current = maintenant
      api(`${base}/ecrit/`, { method: 'POST' }).catch(() => {})
    }
  }

  /** L'avion en papier s'envole du bouton Envoyer. */
  function envol() {
    jouerEnvoi()
    const b = bouton.current
    if (!b || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const r = b.getBoundingClientRect()
    const avion = document.createElement('span')
    avion.className = 'avion-papier'
    avion.innerHTML = '<svg viewBox="0 0 24 24"><path d="M22 2L11 13M22 2l-7 20-4-9-9-4z"/></svg>'
    avion.style.left = `${r.left + r.width / 2 - 12}px`
    avion.style.top = `${r.top + r.height / 2 - 12}px`
    document.body.appendChild(avion)
    const sens = document.documentElement.dir === 'rtl' ? -1 : 1
    avion.animate([
      { transform: 'translate(0, 0) rotate(0deg) scale(1)', opacity: 1 },
      { transform: `translate(${sens * 60}px, -40px) rotate(${sens * -10}deg) scale(1.1)`, opacity: 1, offset: 0.35 },
      { transform: `translate(${sens * 260}px, -260px) rotate(${sens * -25}deg) scale(.4)`, opacity: 0 },
    ], { duration: 900, easing: 'cubic-bezier(.4, 0, .6, 1)' }).onfinish = () => avion.remove()
  }

  // US41 : recherche dans la conversation (anti-rebond, 2 caractères minimum)
  useEffect(() => {
    if (term.length < 2) { const t0 = setTimeout(() => setFound(null), 0); return () => clearTimeout(t0) }
    const t = setTimeout(() => {
      api(`${base}/search/?q=${encodeURIComponent(term)}`).then(setFound).catch(() => setFound({ count: 0, results: [] }))
    }, 300)
    return () => clearTimeout(t)
  }, [term, base])

  async function loadOlder() {
    const el = body.current, height = el.scrollHeight
    const d = await api(`${base}/messages/?before=${messages[0].id}`)
    skipScroll.current = true
    setMessages((l) => [...d.results, ...l]); setHasMore(d.has_more)
    requestAnimationFrame(() => { el.scrollTop = el.scrollHeight - height })
  }

  function closeSearch() { setSearching(false); setQ(''); setFound(null) }

  // Remonte l'historique jusqu'à trouver le message, puis y fait défiler et le met en surbrillance.
  async function jumpTo(id) {
    let list = messages, more = hasMore
    while (!list.some((m) => m.id === id) && more) {
      const d = await api(`${base}/messages/?before=${list[0].id}`)
      list = [...d.results, ...list]; more = d.has_more
    }
    if (list.length !== messages.length) skipScroll.current = true
    setMessages(list); setHasMore(more); setHit(id)
    requestAnimationFrame(() => document.getElementById(`msg-${id}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }))
    setTimeout(() => setHit((h) => (h === id ? null : h)), 2500)
  }

  async function send(e) {
    e?.preventDefault()
    const text = draft.trim()
    if (!text || busy) return
    setBusy(true)
    try {
      const m = await api(`${base}/messages/`, { method: 'POST', body: { body: text } })
      setMessages((l) => upsert(l, m)); setDraft('')
      envol()
      if (m.signale) notify('Pour votre sécurité, les coordonnées ont été masquées. Restez sur RENTILI pour échanger et payer.')
    } catch (err) { notify(err.fields.body?.[0] || err.message, 'error') } finally { setBusy(false) }
  }

  async function edit(id, text) {
    try {
      const m = await api(`/messaging/messages/${id}/`, { method: 'PATCH', body: { body: text } })
      setMessages((l) => upsert(l, m))
      return true
    } catch (err) {
      notify(err.fields.body?.[0] || err.message, 'error')
      return false
    }
  }

  async function remove(id) {
    if (!window.confirm('Supprimer ce message ? Son contenu sera retiré pour les deux participants.')) return
    try {
      await api(`/messaging/messages/${id}/`, { method: 'DELETE' })
      setMessages((l) => l.map((m) => (m.id === id ? { ...m, body: '', is_deleted: true } : m)))
    } catch (err) { notify(err.message, 'error') }
  }

  if (missing) return <div className="chat-empty"><div><h3>Conversation introuvable</h3><Link className="btn" to="/messages">Retour aux messages</Link></div></div>
  if (!conv || !messages) return <div className="chat-empty">Chargement…</div>

  return (
    <>
      <div className="thread-head">
        <Link className="back btn ghost sm" to="/messages" aria-label="Retour">←</Link>
        <Avatar user={conv.other} />
        <div className="grow" style={{ minWidth: 0 }}>
          <Link to={`/membres/${conv.other.id}`} style={{ textDecoration: 'none' }}><b>{conv.other.display_name}</b></Link>
          <div className="muted small">À propos de : {conv.listing_title || `annonce n° ${conv.listing_id}`}</div>
        </div>
        <button className="btn ghost sm" type="button" aria-label="Rechercher dans la conversation" title="Rechercher dans la conversation"
          onClick={() => (searching ? closeSearch() : setSearching(true))}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        </button>
      </div>
      {searching && (
        <div className="thread-search">
          <div className="row">
            <input className="input grow" type="search" autoFocus value={q} onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Escape') closeSearch() }} placeholder="Rechercher dans cette conversation…" />
            <button className="btn ghost sm" type="button" onClick={closeSearch}>Fermer</button>
          </div>
          {term.length >= 2 && found && (
            <div className="search-results">
              <div className="muted small search-count">
                {found.count === 0 ? 'Aucun message trouvé.' : `${found.count} résultat${found.count > 1 ? 's' : ''}`}
              </div>
              {found.results.map((m) => (
                <button key={m.id} type="button" className="search-hit" onClick={() => jumpTo(m.id)}>
                  <span className="muted small">
                    {m.sender === me.id ? 'Vous' : conv.other.first_name} · {new Date(m.created_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}
                  </span>
                  <span><Highlight text={snippet(m.body, term, 50)} term={term} /></span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      <div className="thread-body" ref={body}>
        {hasMore && <button className="btn ghost sm older" onClick={loadOlder}>Messages précédents</button>}
        {messages.map((m, i) => {
          const day = new Date(m.created_at).toDateString()
          const sep = i === 0 || day !== new Date(messages.at(i - 1).created_at).toDateString()
          return (
            <div key={m.id} style={{ display: 'contents' }}>
              {sep && <span className="day-sep">{dayLabel(m.created_at)}</span>}
              <MessageBubble message={m} mine={m.sender === me.id} highlighted={hit === m.id} onEdit={edit} onDelete={remove} nouveau={!anciens?.has(m.id)} />
            </div>
          )
        })}
        {autreEcrit && (
          <div className="bubble-row ecrit" role="status" aria-label={`${conv.other.display_name} écrit…`}>
            <div className="bubble"><span className="points"><i /><i /><i /></span></div>
          </div>
        )}
      </div>
      {risques(draft).length > 0 && (
        <div className="flag-note" style={{ padding: '6px 18px', background: 'var(--amber-soft)' }}>
          Votre message contient : {risques(draft).join(', ')}. Ces informations seront masquées : gardez vos échanges et paiements sur RENTILI.
        </div>
      )}
      <form className="composer" onSubmit={send}>
        <textarea className="input" rows={1} value={draft} maxLength={2000} placeholder="Écrivez votre message…"
          onChange={(e) => ecrire(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) send(e) }} />
        <button ref={bouton} className="btn bouton-envoi" disabled={busy || !draft.trim()}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M22 2L11 13M22 2l-7 20-4-9-9-4z" /></svg>Envoyer
        </button>
      </form>
    </>
  )
}