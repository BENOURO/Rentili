import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api/client'
import { useAuth } from '../../auth/AuthContext'
import { useToast } from '../../components/Toast'

/** US09 — Gestion des comptes : recherche, activation, désactivation, rôle administrateur. */
export default function Utilisateurs() {
  const { user: moi } = useAuth()
  const notify = useToast()
  const [q, setQ] = useState('')
  const [statut, setStatut] = useState('')
  const [page, setPage] = useState(1)
  const [data, setData] = useState(null)

  const charger = useCallback(() => {
    const p = new URLSearchParams({ page })
    if (q) p.set('q', q)
    if (statut) p.set('statut', statut)
    return api(`/administration/utilisateurs/?${p}`).then(setData)
  }, [q, statut, page])
  useEffect(() => { const t = setTimeout(charger, 250); return () => clearTimeout(t) }, [charger])

  async function modifier(u, champs, question) {
    if (question && !window.confirm(question)) return
    try {
      await api(`/administration/utilisateurs/${u.id}/`, { method: 'PATCH', body: champs })
      notify('Compte mis à jour.'); charger()
    } catch (err) { notify(err.fields.detail || err.message, 'error') }
  }

  return (
    <>
      <h1>Utilisateurs</h1>
      <div className="row mb">
        <input className="input grow" placeholder="Rechercher (nom, email, ville)" value={q} onChange={(e) => { setQ(e.target.value); setPage(1) }} style={{ maxWidth: 360 }} />
        <div className="filtres" style={{ margin: 0 }}>{[['', 'Tous'], ['actifs', 'Actifs'], ['desactives', 'Désactivés'], ['non_verifies', 'Email non vérifié'], ['admins', 'Administrateurs']].map(([v, l]) =>
          <button key={v} className={statut === v ? 'on' : ''} onClick={() => { setStatut(v); setPage(1) }}>{l}</button>)}</div>
      </div>
      {!data ? <p className="muted">Chargement…</p> : (
        <div className="card table-wrap"><table className="table">
          <thead><tr><th>Membre</th><th>Inscription</th><th>Activité</th><th>État</th><th /></tr></thead>
          <tbody>{data.results.map((u) => (
            <tr key={u.id}>
              <td><Link to={`/membres/${u.id}`}><b>{u.first_name} {u.last_name}</b></Link><div className="small muted">{u.email}{u.city && ` · ${u.city}`}</div></td>
              <td className="small">{new Date(u.date_joined).toLocaleDateString('fr-FR')}</td>
              <td className="small">{u.nb_annonces} annonce(s) · {u.nb_reservations} réservation(s){u.nb_signalements > 0 && <div><span className="pill ko">{u.nb_signalements} signalement(s)</span></div>}</td>
              <td>
                <span className={`pill ${u.is_active ? 'ok' : 'ko'}`}>{u.is_active ? 'Actif' : 'Désactivé'}</span>{' '}
                {u.is_staff && <span className="pill">Admin</span>}{' '}
                {!u.email_verified && <span className="pill warn">Email non vérifié</span>}
              </td>
              <td style={{ whiteSpace: 'nowrap' }}>{u.id !== moi.id && (
                <div className="row" style={{ gap: 6 }}>
                  {u.is_active
                    ? <button className="btn danger sm" onClick={() => modifier(u, { is_active: false }, `Désactiver ${u.email} ? Ses annonces seront retirées et ses réservations à venir annulées.`)}>Désactiver</button>
                    : <button className="btn sm" onClick={() => modifier(u, { is_active: true })}>Réactiver</button>}
                  <button className="btn ghost sm" onClick={() => modifier(u, { is_staff: !u.is_staff }, u.is_staff ? 'Retirer le rôle administrateur ?' : 'Donner le rôle administrateur ?')}>
                    {u.is_staff ? 'Retirer admin' : 'Rendre admin'}</button>
                </div>)}</td>
            </tr>))}</tbody>
        </table>
        <div className="pager">
          {data.previous && <button className="btn ghost sm" onClick={() => setPage(page - 1)}>Précédent</button>}
          <span className="muted small">{data.count} compte(s) · page {page}</span>
          {data.next && <button className="btn ghost sm" onClick={() => setPage(page + 1)}>Suivant</button>}
        </div></div>
      )}
    </>
  )
}
