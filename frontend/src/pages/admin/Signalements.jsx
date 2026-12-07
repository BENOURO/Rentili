import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api/client'
import { useToast } from '../../components/Toast'

const ACTIONS = {
  AVIS: [['masquer', "Masquer l'avis"], ['desactiver', "Désactiver l'auteur"]],
  ANNONCE: [['retirer', "Retirer l'annonce"], ['desactiver', 'Désactiver le propriétaire']],
  UTILISATEUR: [['desactiver', 'Désactiver le compte']],
  MESSAGE: [['masquer', 'Supprimer le message'], ['desactiver', "Désactiver l'expéditeur"]],
}
const date = (iso) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

/** US34 — Traiter les signalements des membres. */
export default function Signalements() {
  const notify = useToast()
  const [statut, setStatut] = useState('OUVERT')
  const [liste, setListe] = useState(null)
  const charger = useCallback(() => api(`/administration/signalements/?statut=${statut}`).then((d) => setListe(d.results)), [statut])
  useEffect(() => { charger() }, [charger])

  async function decider(s, action) {
    if (action === 'desactiver' && !window.confirm('Désactiver ce compte ? Il ne pourra plus se connecter et ses annonces seront retirées.')) return
    const note = action === 'rejeter' ? window.prompt('Note (facultative) : pourquoi le contenu est conforme ?') ?? '' : ''
    try {
      if (action === 'rejeter') await api(`/administration/signalements/${s.id}/rejeter/`, { method: 'POST', body: { note } })
      else await api(`/administration/signalements/${s.id}/traiter/`, { method: 'POST', body: { action } })
      notify(action === 'rejeter' ? 'Signalement rejeté.' : 'Décision appliquée.'); charger()
    } catch (err) { notify(err.fields.detail || err.fields.action?.[0] || err.message, 'error') }
  }

  return (
    <>
      <h1>Signalements</h1>
      <div className="filtres">{[['OUVERT', 'À traiter'], ['TRAITE', 'Traités'], ['REJETE', 'Rejetés']].map(([v, l]) =>
        <button key={v} className={statut === v ? 'on' : ''} onClick={() => setStatut(v)}>{l}</button>)}</div>
      {liste === null ? <p className="muted">Chargement…</p> : liste.length === 0 ? <div className="empty"><h3>Rien à afficher</h3><p>Aucun signalement dans cette liste.</p></div> : (
        <div className="stack">{liste.map((s) => (
          <div key={s.id} className="card">
            <div className="row between">
              <div className="row"><span className="pill">{s.cible_label}</span><b>{s.motif_label}</b>
                {s.nb_signalements > 1 && <span className="pill ko">{s.nb_signalements} signalements</span>}</div>
              <span className="small muted">{date(s.date_creation)} · par {s.auteur?.nom || 'compte supprimé'}</span>
            </div>
            {s.cible ? (
              <div className="quote">
                {s.cible.texte}
                <div className="small muted" style={{ marginTop: 4 }}>
                  {s.cible.note && `Note ${s.cible.note}/5 · `}{s.cible.score_fraude != null && `Score de fraude ${Math.round(s.cible.score_fraude * 100)} % · `}
                  {s.cible.proprietaire && `Propriétaire : ${s.cible.proprietaire} · `}{s.cible.expediteur && `Expéditeur : ${s.cible.expediteur} · `}
                  {s.cible.email && `${s.cible.email} · `}{s.cible.lien && <Link to={s.cible.lien}>Voir</Link>}
                </div>
              </div>
            ) : <p className="muted small">Contenu introuvable (déjà supprimé).</p>}
            {s.description && <p className="small" style={{ margin: '6px 0' }}><span className="muted">Précisions : </span>{s.description}</p>}
            {s.statut === 'OUVERT' ? (
              <div className="resa-actions">
                {(ACTIONS[s.cible_type] || []).map(([a, l]) => <button key={a} className={`btn sm ${a === 'desactiver' ? 'danger' : ''}`} onClick={() => decider(s, a)}>{l}</button>)}
                <button className="btn ghost sm" onClick={() => decider(s, 'rejeter')}>Contenu conforme (rejeter)</button>
              </div>
            ) : <p className="small muted" style={{ margin: 0 }}>{s.statut_label} le {date(s.date_traitement)} · décision : {s.action || 'aucune'}{s.note_admin && ` · ${s.note_admin}`}</p>}
          </div>
        ))}</div>
      )}
    </>
  )
}
