import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api/client'
import { dt } from '../reservations/format'
import './StatistiquesAnnonces.css'

const pct = (v) => (v == null ? '—' : `${v} %`)
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`

/** Petite barre de progression (0–100 %). */
function Jauge({ valeur }) {
  if (valeur == null) return <span className="sa-vide">—</span>
  const v = Math.max(0, Math.min(100, Number(valeur)))
  return (
    <div className="sa-jauge" title={`${v} %`}>
      <span className="sa-jauge-fond"><span style={{ width: `${v}%` }} /></span>
      <span className="sa-jauge-texte">{v} %</span>
    </div>
  )
}

/** Note sur 5 en étoiles. */
function Etoiles({ note }) {
  const n = Math.round(Number(note) || 0)
  return <span className="sa-etoiles" aria-label={`${note} sur 5`}>{'★★★★★'.slice(0, n)}<span>{'★★★★★'.slice(n)}</span></span>
}

/** US20 — Performance des annonces et satisfaction par catégorie. */
export default function StatistiquesAnnonces() {
  const [d, setD] = useState(null)
  useEffect(() => { api('/administration/statistiques-annonces/').then(setD) }, [])
  if (!d) return <p className="muted">Chargement…</p>

  const somme = (cle) => d.annonces.reduce((s, a) => s + Number(a[cle] || 0), 0)
  const totalAvis = d.sentiment_par_categorie.reduce((s, c) => s + c.total, 0)
  const resume = [
    ['Annonces actives', d.annonces.length],
    ['Vues', somme('vues')],
    ['Demandes', somme('demandes')],
    ['Revenus', dt(somme('revenus'))],
    ['Avis', totalAvis],
  ]

  return (
    <>
      <h1>Statistiques des annonces</h1>
      <p className="muted">Performance de chaque annonce active et satisfaction des locataires par catégorie.</p>

      <div className="sa-resume">{resume.map(([l, v]) => (
        <div key={l} className="sa-tuile"><span>{l}</span><b>{v}</b></div>))}</div>

      <h2>Performance par annonce</h2>
      <div className="card sa-carte mb">
        {d.annonces.length === 0 ? <div className="sa-aucun">Aucune annonce active pour l'instant.</div> : (
        <div className="table-wrap"><table className="sa-table">
          <thead><tr>
            <th>Annonce</th><th className="num">Vues</th><th className="num">Demandes</th>
            <th>Conversion</th><th>Taux de réservation</th><th className="num">Revenus</th><th>Satisfaction</th>
          </tr></thead>
          <tbody>{d.annonces.map((a) => (
            <tr key={a.annonce.id}>
              <td data-label="Annonce">
                <Link className="sa-titre" to={`/annonces/${a.annonce.id}/statistiques`}>{a.annonce.titre}</Link>
                <span className="sa-cat">{a.annonce.categorie}</span>
              </td>
              <td data-label="Vues" className="num">{a.vues}</td>
              <td data-label="Demandes" className="num">{a.demandes}</td>
              <td data-label="Conversion"><Jauge valeur={a.taux_conversion} /></td>
              <td data-label="Taux de réservation"><Jauge valeur={a.taux_reservation} /></td>
              <td data-label="Revenus" className="num"><b>{dt(a.revenus)}</b></td>
              <td data-label="Satisfaction">{a.sentiment.total ? (
                <div className="sa-satisfaction">
                  <Etoiles note={a.note_moyenne} /> <b>{a.note_moyenne}/5</b>
                  <div className="sa-sous">{pluriel(a.sentiment.total, 'avis')} · {pct(a.sentiment.pourcentage_positif)} positifs</div>
                </div>) : <span className="sa-vide">Pas encore d'avis</span>}</td>
            </tr>))}</tbody>
        </table></div>)}
      </div>

      <h2>Satisfaction par catégorie</h2>
      <div className="sa-legende">
        <span><i className="pos" />Positifs</span><span><i className="neu" />Neutres</span><span><i className="neg" />Négatifs</span>
      </div>
      <div className="sa-categories">{[...d.sentiment_par_categorie].sort((x, y) => y.total - x.total).map((c) => {
        const classes = c.positif + c.neutre + c.negatif
        const part = (n) => `${classes ? (n / classes) * 100 : 0}%`
        return (
          <div key={c.categorie} className={`card sa-categorie ${c.total ? '' : 'vide'}`}>
            <div className="sa-categorie-tete"><b>{c.categorie}</b><span className="muted small">{pluriel(c.total, 'avis')}</span></div>
            {classes > 0 ? (
              <>
                <div className="sa-barre" role="img" aria-label={`${c.positif} positifs, ${c.neutre} neutres, ${c.negatif} négatifs`}>
                  <span className="pos" style={{ width: part(c.positif) }} />
                  <span className="neu" style={{ width: part(c.neutre) }} />
                  <span className="neg" style={{ width: part(c.negatif) }} />
                </div>
                <div className="sa-chiffres"><span>{c.positif} pos.</span><span>{c.neutre} neutres</span><span>{c.negatif} nég.</span></div>
              </>
            ) : <div className="sa-sous">{c.total ? 'Avis pas encore analysés' : 'Aucun avis pour cette catégorie'}</div>}
          </div>)
      })}</div>
    </>
  )
}
