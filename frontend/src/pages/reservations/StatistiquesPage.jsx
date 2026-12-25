import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../../api/client'
import { BarresPrevision } from '../../avance/Charts'
import SentimentResume from '../../avance/SentimentResume'
import { dt, STATUTS } from './format'
import '../../avance/avance.css'
import './reservations.css'

const pct = (v) => (v == null ? '—' : `${v} %`)

function semainesPassees(n) {
  const lundi = new Date(); lundi.setDate(lundi.getDate() - ((lundi.getDay() + 6) % 7))
  return Array.from({ length: n }, (_, i) => { const d = new Date(lundi); d.setDate(d.getDate() - 7 * (n - 1 - i)); return d.toISOString() })
}

/** US20 — Statistiques d'une annonce (propriétaire ou administrateur). */
export function StatistiquesAnnoncePage() {
  const { id } = useParams()
  const [s, setS] = useState(null)
  const [erreur, setErreur] = useState('')
  useEffect(() => { api(`/reservations/annonces/${id}/statistiques/`).then(setS).catch((e) => setErreur(e.message)) }, [id])
  if (erreur) return <div className="wrap page"><div className="empty"><h3>{erreur}</h3></div></div>
  if (!s) return <div className="wrap page muted">Chargement…</div>
  const semaines = semainesPassees(s.demandes_par_semaine.length)
  const futures = Array.from({ length: 4 }, (_, i) => { const d = new Date(semaines.at(-1)); d.setDate(d.getDate() + 7 * (i + 1)); return d.toISOString() })
  return (
    <div className="wrap page">
      <div className="page-head"><div><h1>{s.annonce.titre}</h1><p className="muted" style={{ margin: 0 }}>Ses vues, ses demandes et ce qu'il a rapporté.</p></div>
        <Link className="btn ghost" to={`/annonces/${id}`}>Voir l'annonce</Link></div>
      <div className="kpis">
        <div className="kpi"><span className="muted">Vues</span><b>{s.vues}</b></div>
        <div className="kpi"><span className="muted">Demandes</span><b>{s.demandes}</b><span className="small muted">conversion {pct(s.taux_conversion)}</span></div>
        <div className="kpi"><span className="muted">Taux de réservation</span><b>{pct(s.taux_reservation)}</b><span className="small muted">refus {pct(s.taux_refus)}</span></div>
        <div className="kpi"><span className="muted">Jours loués</span><b>{s.jours_loues}</b></div>
        <div className="kpi"><span className="muted">Revenus</span><b>{dt(s.revenus)}</b></div>
        <div className="kpi"><span className="muted">Note moyenne</span><b>{s.note_moyenne ?? '—'}</b></div>
      </div>
      <div className="grid-2">
        <div className="card"><h3>Demandes par semaine et prévision</h3>
          <BarresPrevision semaines={semaines} valeurs={s.demandes_par_semaine} semainesPrevues={futures} prevision={s.demandes_prevues} /></div>
        <div className="card">
          <h3>Réservations par statut</h3>
          <div className="small">{Object.entries(s.par_statut).map(([k, v]) => <div key={k} className="row between"><span>{STATUTS[k]?.label || k}</span><b>{v}</b></div>)}</div>
          <SentimentResume resume={{ ...s.sentiment, note_moyenne: s.note_moyenne }} />
        </div>
      </div>
    </div>
  )
}

/** US20 — Tableau récapitulatif de toutes mes annonces. */
export default function MesStatistiquesPage() {
  const [d, setD] = useState(null)
  useEffect(() => { api('/reservations/annonces/statistiques/').then(setD) }, [])
  if (!d) return <div className="wrap page muted">Chargement…</div>
  return (
    <div className="wrap page">
      <h1>Statistiques de mes annonces</h1>
      <div className="kpis">
        <div className="kpi"><span className="muted">Vues</span><b>{d.total.vues}</b></div>
        <div className="kpi"><span className="muted">Demandes reçues</span><b>{d.total.demandes}</b></div>
        <div className="kpi"><span className="muted">Locations confirmées</span><b>{d.total.confirmees}</b></div>
        <div className="kpi"><span className="muted">Revenus</span><b>{dt(d.total.revenus)}</b></div>
      </div>
      {d.annonces.length === 0 ? <div className="empty"><h3>Aucune annonce active</h3><Link className="btn" to="/annonces/publier">Publier une annonce</Link></div> : (
        <div className="card table-wrap"><table className="table">
          <thead><tr><th>Annonce</th><th>Vues</th><th>Demandes</th><th>Confirmées</th><th>Taux</th><th>Revenus</th></tr></thead>
          <tbody>{d.annonces.map((a) => (
            <tr key={a.id}><td><Link to={`/annonces/${a.id}/statistiques`}><b>{a.titre}</b></Link><div className="small muted">{a.categorie}</div></td>
              <td>{a.vues}</td><td>{a.demandes}</td><td>{a.confirmees}</td><td>{pct(a.taux_reservation)}</td><td>{dt(a.revenus)}</td></tr>))}</tbody>
        </table></div>
      )}
    </div>
  )
}
