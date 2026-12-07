import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api/client'
import { SqLignes } from '../../components/Squelettes'
import { useToast } from '../../components/Toast'
import { useT } from '../../i18n'
import { dt } from './format'
import './reservations.css'

/** Mes alertes : chaque alerte envoie un email quand un nouvel objet correspond. Pause ou suppression en un clic. */
export default function AlertesPage() {
  const t = useT()
  const notify = useToast()
  const [liste, setListe] = useState(null)
  useEffect(() => { api('/reservations/alertes/').then((d) => setListe(d.results || d)).catch(() => setListe([])) }, [])

  async function basculer(a) {
    const r = await api(`/reservations/alertes/${a.id}/`, { method: 'PATCH', body: { active: !a.active } })
    setListe((l) => l.map((x) => (x.id === a.id ? r : x)))
    notify(r.active ? t('Alerte réactivée.') : t('Alerte en pause.'))
  }
  async function supprimer(a) {
    await api(`/reservations/alertes/${a.id}/`, { method: 'DELETE' })
    setListe((l) => l.filter((x) => x.id !== a.id))
    notify(t('Alerte supprimée.'))
  }

  return (
    <div className="wrap page">
      <div className="page-head"><div><h1>{t('Mes alertes')}</h1>
        <p className="muted" style={{ margin: 0 }}>{t("On vous écrit dès qu'un nouvel objet correspond à l'une de vos recherches.")}</p></div></div>
      {liste === null ? <SqLignes n={3} />
        : liste.length === 0 ? (
          <div className="empty">
            <h3>{t('Aucune alerte pour le moment')}</h3>
            <p>{t("Faites une recherche dans les objets, puis « M'alerter des nouveaux objets ».")}</p>
            <Link className="btn" to="/annonces">{t('Chercher un objet')}</Link>
          </div>
        ) : (
          <ul className="alertes">
            {liste.map((a) => (
              <li key={a.id} className={`card alerte${a.active ? '' : ' en-pause'}`}>
                <div className="alerte-criteres">
                  {a.recherche && <span className="tag">« {a.recherche} »</span>}
                  {a.categorie_nom && <span className="tag">{t(a.categorie_nom)}</span>}
                  {a.ville && <span className="tag">{a.ville}</span>}
                  {a.prix_max && <span className="tag">≤ {dt(a.prix_max)} {t('/ jour')}</span>}
                </div>
                <p className="muted small">{a.nb_envois ? t('{n} email(s) envoyé(s)', { n: a.nb_envois }) : t('Aucun objet trouvé pour le moment')}</p>
                <div className="alerte-actions">
                  <label className="interrupteur">
                    <input type="checkbox" checked={a.active} onChange={() => basculer(a)} />
                    <span aria-hidden="true" />{a.active ? t('Active') : t('En pause')}
                  </label>
                  <button type="button" className="btn ghost sm" onClick={() => supprimer(a)}>{t('Supprimer')}</button>
                </div>
              </li>
            ))}
          </ul>
        )}
    </div>
  )
}
