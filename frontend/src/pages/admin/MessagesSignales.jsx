import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api/client'

/** US43 — Messages où la modération automatique a masqué des coordonnées ou repéré un paiement hors plateforme. */
export default function MessagesSignales() {
  const [liste, setListe] = useState(null)
  useEffect(() => { api('/administration/messages-signales/').then(setListe) }, [])
  return (
    <>
      <h1>Messages signalés</h1>
      <p className="muted">Les insultes sont refusées à l'envoi. Les numéros, emails et liens sont masqués automatiquement, et les messages concernés apparaissent ici.</p>
      {liste === null ? <p className="muted">Chargement…</p> : liste.length === 0 ? <div className="empty"><h3>Aucun message signalé</h3></div> : (
        <div className="card table-wrap"><table className="table">
          <thead><tr><th>Message</th><th>Expéditeur</th><th>Annonce</th><th>Motifs</th><th>Date</th></tr></thead>
          <tbody>{liste.map((m) => (
            <tr key={m.id}>
              <td style={{ maxWidth: 320 }}>{m.texte}</td>
              <td><Link to={`/membres/${m.expediteur_id}`}>{m.expediteur}</Link></td>
              <td>{m.annonce}</td>
              <td>{m.motifs.map((x) => <span key={x} className="pill warn" style={{ margin: '0 4px 4px 0' }}>{x}</span>)}</td>
              <td className="small muted">{new Date(m.date).toLocaleDateString('fr-FR')}</td>
            </tr>))}</tbody>
        </table></div>
      )}
    </>
  )
}
