import { useCallback, useEffect, useState } from 'react'
import { api } from '../../api/client'
import { SentimentBadge } from '../../avance/SentimentResume'
import { useToast } from '../../components/Toast'

const STATUTS = { EN_ATTENTE: ['En attente', 'warn'], PUBLIE: ['Publié', 'ok'], MASQUE: ['Masqué', 'ko'] }
const niveau = (s) => (s >= 0.6 ? 'haut' : s >= 0.3 ? 'moyen' : 'bas')

/** US35 — Avis jugés suspects par l'analyse (score de fraude et raisons), à publier ou masquer. */
export default function AvisSuspects() {
  const notify = useToast()
  const [liste, setListe] = useState(null)
  const charger = useCallback(() => api('/administration/avis-suspects/').then(setListe), [])
  useEffect(() => { charger() }, [charger])

  async function moderer(id, decision) {
    await api(`/administration/avis/${id}/moderer/`, { method: 'POST', body: { decision } })
    notify(decision === 'publier' ? 'Avis publié.' : decision === 'masquer' ? 'Avis masqué.' : 'Avis supprimé.'); charger()
  }

  return (
    <>
      <h1>Avis suspects</h1>
      <p className="muted">Chaque avis reçoit un score de fraude de 0 à 100 %. À partir de 60 %, il n'est pas publié tant qu'un administrateur ne l'a pas validé.</p>
      {liste === null ? <p className="muted">Chargement…</p> : liste.length === 0 ? <div className="empty"><h3>Aucun avis suspect</h3></div> : (
        <div className="stack">{liste.map((a) => (
          <div key={a.idAvis} className="card">
            <div className="row between">
              <div className="row"><b>{a.annonce_titre}</b><span className="small muted">par {a.locataire_name} · {a.note}/5</span><SentimentBadge value={a.sentiment} /></div>
              <div className="row"><span className={`pill ${STATUTS[a.statut]?.[1] || ''}`}>{STATUTS[a.statut]?.[0] || a.statut}</span>
                <span className={`score ${niveau(a.scoreFraude)}`}>{Math.round(a.scoreFraude * 100)} %</span></div>
            </div>
            <div className="quote">{a.commentaire}</div>
            {a.raisons?.length > 0 && <ul className="small" style={{ margin: '4px 0 0', paddingLeft: 18 }}>{a.raisons.map((r) => <li key={r}>{r}</li>)}</ul>}
            <div className="resa-actions" style={{ marginTop: 10 }}>
              {a.statut !== 'PUBLIE' && <button className="btn sm" onClick={() => moderer(a.idAvis, 'publier')}>Publier</button>}
              {a.statut !== 'MASQUE' && <button className="btn ghost sm" onClick={() => moderer(a.idAvis, 'masquer')}>Masquer</button>}
              <button className="btn danger sm" onClick={() => moderer(a.idAvis, 'supprimer')}>Supprimer</button>
            </div>
          </div>
        ))}</div>
      )}
    </>
  )
}
