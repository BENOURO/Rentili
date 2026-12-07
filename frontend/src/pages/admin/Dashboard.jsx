import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api/client'
import { BarresPrevision } from '../../avance/Charts'
import SentimentResume from '../../avance/SentimentResume'
import { dt } from '../reservations/format'

/** US36 — Tableau de bord de la plateforme. */
export default function Dashboard() {
  const [d, setD] = useState(null)
  const [ia, setIa] = useState(null)
  useEffect(() => {
    api('/administration/tableau-de-bord/').then(setD)
    api('/ia/statut/').then(setIa)
  }, [])
  if (!d) return <p className="muted">Chargement…</p>
  const r = d.reservations.par_statut
  return (
    <>
      <div className="page-head">
        <div><h1 style={{ margin: 0 }}>Tableau de bord</h1><p className="muted" style={{ margin: 0 }}>Vue d'ensemble de RENTILI</p></div>
        {ia && <span className={`pill ${ia.gemini ? 'ok' : 'warn'}`} title={ia.modele || ''}>IA : {ia.fournisseur}</span>}
      </div>

      {(d.moderation.signalements_ouverts > 0 || d.avis.en_attente > 0) && (
        <div className="kpis">
          {d.moderation.signalements_ouverts > 0 && <Link to="/administration/signalements" className="kpi alerte" style={{ textDecoration: 'none' }}><span className="muted">À traiter</span><b>{d.moderation.signalements_ouverts}</b>signalement(s) ouvert(s)</Link>}
          {d.avis.en_attente > 0 && <Link to="/administration/avis" className="kpi alerte" style={{ textDecoration: 'none' }}><span className="muted">À modérer</span><b>{d.avis.en_attente}</b>avis suspect(s) en attente</Link>}
        </div>
      )}

      <div className="kpis">
        <div className="kpi"><span className="muted">Membres</span><b>{d.membres.total}</b><span className="small muted">+{d.membres.nouveaux_7j} cette semaine</span></div>
        <div className="kpi"><span className="muted">Annonces actives</span><b>{d.annonces.actives}</b><span className="small muted">{d.annonces.vues} vues</span></div>
        <div className="kpi"><span className="muted">Réservations</span><b>{d.reservations.total}</b><span className="small muted">{r.EN_ATTENTE} en attente · {r.ACCEPTEE} acceptées</span></div>
        <div className="kpi"><span className="muted">Chiffre d'affaires</span><b>{dt(d.reservations.revenus)}</b><span className="small muted">locations acceptées et terminées</span></div>
        <div className="kpi"><span className="muted">Note moyenne</span><b>{d.avis.note_moyenne} / 5</b><span className="small muted">{d.avis.total} avis publiés</span></div>
        <div className="kpi"><span className="muted">Comptes désactivés</span><b>{d.membres.desactives}</b><span className="small muted">{d.membres.email_non_verifie} email(s) non vérifié(s)</span></div>
      </div>

      <div className="grid-2">
        <div className="card"><h3>Demandes de réservation par semaine</h3>
          <BarresPrevision semaines={d.reservations.demandes.semaines} valeurs={d.reservations.demandes.valeurs} hauteur={150} /></div>
        <div className="card"><h3>Inscriptions par semaine</h3>
          <BarresPrevision semaines={d.membres.inscriptions.semaines} valeurs={d.membres.inscriptions.valeurs} hauteur={150} /></div>
      </div>

      <div className="grid-2" style={{ marginTop: 16 }}>
        <div className="card"><SentimentResume resume={{ ...d.avis }} titre="Satisfaction des locataires" />
          <p className="small muted" style={{ marginTop: 10 }}>{d.avis.masques} avis masqué(s) · {d.avis.suspects} au score de fraude élevé · {d.moderation.messages_signales} message(s) signalé(s) par la modération</p></div>
        <div className="card"><h3>Catégories</h3>
          <table className="table"><thead><tr><th>Catégorie</th><th>Annonces</th><th>Réservations</th></tr></thead>
            <tbody>{d.categories.map((c) => <tr key={c.nom}><td>{c.nom}</td><td>{c.annonces}</td><td>{c.reservations}</td></tr>)}</tbody></table></div>
      </div>
    </>
  )
}
