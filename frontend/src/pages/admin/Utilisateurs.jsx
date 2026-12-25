import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api/client'
import { useAuth } from '../../auth/AuthContext'
import Avatar from '../../components/Avatar'
import { useToast } from '../../components/Toast'
import './Utilisateurs.css'

const FILTRES = [['', 'Tous'], ['actifs', 'Actifs'], ['desactives', 'Désactivés'], ['non_verifies', 'Email non vérifié'], ['admins', 'Administrateurs']]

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
      <div className="utilisateurs-tete">
        <div>
          <h1>Utilisateurs</h1>
          <p className="muted">{data ? `${data.count} compte${data.count > 1 ? 's' : ''}` : 'Gérez les comptes des membres et des administrateurs.'}</p>
        </div>
      </div>
      <div className="utilisateurs-outils">
        <label className="utilisateurs-recherche">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
          <input className="input" type="search" aria-label="Rechercher un compte" placeholder="Rechercher (nom, email, ville)" value={q} onChange={(e) => { setQ(e.target.value); setPage(1) }} />
        </label>
        <div className="filtres">{FILTRES.map(([v, l]) =>
          <button key={v} className={statut === v ? 'on' : ''} aria-pressed={statut === v} onClick={() => { setStatut(v); setPage(1) }}>{l}</button>)}</div>
      </div>
      {!data ? <p className="muted">Chargement…</p> : (
        <div className="card utilisateurs-carte">
          {data.results.length === 0 ? <div className="utilisateurs-vide">Aucun compte ne correspond à cette recherche.</div> : (
          <div className="table-wrap"><table className="utilisateurs-table">
            <thead><tr><th>Membre</th><th>Inscription</th><th>Activité</th><th>État</th><th className="col-actions"><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>{data.results.map((u) => (
              <tr key={u.id} className={u.is_active ? '' : 'desactive'}>
                <td data-label="Membre">
                  <div className="membre">
                    <Avatar user={u} size={u.is_staff ? 'admin' : ''} />
                    <div>
                      <Link className="membre-nom" to={`/membres/${u.id}`}>{u.first_name} {u.last_name}</Link>
                      <div className="membre-sous">{u.email}{u.city && `, ${u.city}`}</div>
                    </div>
                  </div>
                </td>
                <td data-label="Inscription">
                  <div className="date-ligne">{new Date(u.date_joined).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })}</div>
                  <div className="date-sous">{u.last_login ? `Vu le ${new Date(u.last_login).toLocaleDateString('fr-FR')}` : 'Jamais connecté'}</div>
                </td>
                <td data-label="Activité">
                  <div className="activite">
                    <span className={`compteur ${u.nb_annonces ? '' : 'vide'}`}><b>{u.nb_annonces}</b> annonce{u.nb_annonces > 1 ? 's' : ''}</span>
                    <span className={`compteur ${u.nb_reservations ? '' : 'vide'}`}><b>{u.nb_reservations}</b> réservation{u.nb_reservations > 1 ? 's' : ''}</span>
                    {u.nb_signalements > 0 && <span className="compteur alerte"><b>{u.nb_signalements}</b> signalement{u.nb_signalements > 1 ? 's' : ''}</span>}
                  </div>
                </td>
                <td data-label="État">
                  <div className="etats">
                    <span className={`etat-point ${u.is_active ? 'ok' : 'ko'}`}>{u.is_active ? 'Actif' : 'Désactivé'}</span>
                    {u.is_staff && <span className="pill">Admin</span>}
                    {!u.email_verified && <span className="pill warn">Email non vérifié</span>}
                  </div>
                </td>
                <td className="col-actions">{u.id === moi.id ? <span className="vous">C'est vous</span> : (
                  <div className="actions">
                    <button className="btn ghost sm" onClick={() => modifier(u, { is_staff: !u.is_staff }, u.is_staff ? 'Retirer le rôle administrateur ?' : 'Donner le rôle administrateur ?')}>
                      {u.is_staff ? 'Retirer admin' : 'Rendre admin'}</button>
                    {u.is_active
                      ? <button className="btn danger sm" onClick={() => modifier(u, { is_active: false }, `Désactiver ${u.email} ? Ses annonces seront retirées et ses réservations à venir annulées.`)}>Désactiver</button>
                      : <button className="btn sm" onClick={() => modifier(u, { is_active: true })}>Réactiver</button>}
                  </div>)}</td>
              </tr>))}</tbody>
          </table></div>)}
          {(data.previous || data.next) && (
            <div className="utilisateurs-pied">
              <span className="muted small">Page {page}</span>
              <div className="boutons">
                <button className="btn ghost sm" disabled={!data.previous} onClick={() => setPage(page - 1)}>Précédent</button>
                <button className="btn ghost sm" disabled={!data.next} onClick={() => setPage(page + 1)}>Suivant</button>
              </div>
            </div>)}
        </div>
      )}
    </>
  )
}
