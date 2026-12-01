import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api/client'
import { dt } from '../reservations/format'

const pct = (v) => (v == null ? '—' : `${v} %`)

/** US20 — Performance des annonces et satisfaction par catégorie. */
export default function StatistiquesAnnonces() {
  const [d, setD] = useState(null)
  useEffect(() => { api('/administration/statistiques-annonces/').then(setD) }, [])
  if (!d) return <p className="muted">Chargement…</p>
  return (
    <>
      <h1>Statistiques des annonces</h1>
      <div className="card table-wrap mb"><table className="table">
        <thead><tr><th>Annonce</th><th>Vues</th><th>Demandes</th><th>Conversion</th><th>Taux de réservation</th><th>Revenus</th><th>Satisfaction</th></tr></thead>
        <tbody>{d.annonces.map((a) => (
          <tr key={a.annonce.id}>
            <td><Link to={`/annonces/${a.annonce.id}/statistiques`}><b>{a.annonce.titre}</b></Link><div className="small muted">{a.annonce.categorie}</div></td>
            <td>{a.vues}</td><td>{a.demandes}</td><td>{pct(a.taux_conversion)}</td><td>{pct(a.taux_reservation)}</td>
            <td>{dt(a.revenus)}</td>
            <td>{a.sentiment.total ? <>{pct(a.sentiment.pourcentage_positif)} positifs<div className="small muted">{a.note_moyenne}/5 · {a.sentiment.total} avis</div></> : '—'}</td>
          </tr>))}</tbody>
      </table></div>
      <h2>Satisfaction par catégorie</h2>
      <div className="card table-wrap"><table className="table">
        <thead><tr><th>Catégorie</th><th>Avis</th><th>Positifs</th><th>Neutres</th><th>Négatifs</th></tr></thead>
        <tbody>{d.sentiment_par_categorie.map((c) => (
          <tr key={c.categorie}><td>{c.categorie}</td><td>{c.total}</td><td>{c.positif}</td><td>{c.neutre}</td><td>{c.negatif}</td></tr>))}</tbody>
      </table></div>
    </>
  )
}
