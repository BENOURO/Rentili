import { useEffect, useState } from 'react'
import { api } from '../../api/client'
import { BarresPrevision } from '../../avance/Charts'

const TENDANCE = { hausse: ['En hausse', 'ok'], baisse: ['En baisse', 'ko'], stable: ['Stable', ''] }

/** US28 — Prévision de la demande par catégorie pour les 4 prochaines semaines. */
export default function PrevisionDemande() {
  const [d, setD] = useState(null)
  useEffect(() => { api('/ia/prevision-demande/').then(setD) }, [])
  if (!d) return <p className="muted">Calcul de la prévision…</p>
  return (
    <>
      <h1>Prévision de la demande</h1>
      <p className="muted">Demandes de réservation des 12 dernières semaines et prévision des 4 suivantes. Méthode : {d.methode}.</p>
      {d.lecture && <div className="alert info"><span className="ia-chip" style={{ marginRight: 8 }}>Gemini</span>{d.lecture}</div>}
      <div className="card mb"><h3>Toute la plateforme</h3>
        <BarresPrevision semaines={d.semaines} valeurs={d.total} semainesPrevues={d.semaines_prevues} prevision={d.total_prevu} /></div>
      <div className="grid-2">{d.categories.map((c) => (
        <div key={c.categorie} className="card">
          <div className="row between"><h3 style={{ margin: 0 }}>{c.categorie}</h3><span className={`pill ${TENDANCE[c.tendance][1]}`}>{TENDANCE[c.tendance][0]}</span></div>
          <p className="small muted">{c.total_4_dernieres} demandes ces 4 dernières semaines · {c.prevu_4_prochaines} prévues sur les 4 prochaines</p>
          <BarresPrevision semaines={d.semaines} valeurs={c.historique} semainesPrevues={d.semaines_prevues} prevision={c.prevision} hauteur={130} />
        </div>))}</div>
    </>
  )
}
