import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../../api/client'
import { dt } from './format'
import { useAuth } from '../../auth/AuthContext'
import DatePicker from '../../components/DatePicker'
import Field from '../../components/Field'
import './reservations.css'
import PourVous from '../../avance/PourVous'
import { useT } from '../../i18n'

export default function AnnoncesPage() {
  const { user } = useAuth()
  const t = useT()
  const [params, setParams] = useSearchParams()
  const [data, setData] = useState(null)
  const [categories, setCategories] = useState([])
  const filters = Object.fromEntries(params.entries())
  const [plusDeFiltres, setPlusDeFiltres] = useState(false) // téléphone : filtres secondaires repliés
  const nbActifs = ['categorie', 'ville', 'prix_min', 'prix_max', 'date_debut', 'date_fin'].filter((k) => filters[k]).length

  useEffect(() => {
    api('/reservations/annonces/categories/').then(setCategories).catch(() => setCategories([]))
  }, [])

  useEffect(() => {
    const q = new URLSearchParams(params)
    api(`/reservations/annonces/?${q}`).then(setData).catch(() => setData({ count: 0, results: [] }))
  }, [params])

  const setFilter = (e) => {
    const next = new URLSearchParams(params)
    if (e.target.value) next.set(e.target.name, e.target.value)
    else next.delete(e.target.name)
    next.delete('page')
    setParams(next)
  }

  const chargerPage = (page) => {
    const next = new URLSearchParams(params)
    next.set('page', String(page))
    setParams(next)
  }

  return (
    <div className="wrap page">
      <div className="page-head">
        <div><h1>{t('Objets à louer')}</h1><p className="muted" style={{ margin: 0 }}>{t('Choisissez un objet puis demandez une réservation pour vos dates.')}</p></div>
        {user && <Link className="btn" to="/annonces/publier">{t('Publier une annonce')}</Link>}
      </div>
      <div className="card annonce-filters">
        <div className="grid-2">
          <Field label={t('Recherche')} name="search" value={filters.search || ''} onChange={setFilter} placeholder={t('Titre ou description')} />
          <button type="button" className="btn ghost filtres-toggle" aria-expanded={plusDeFiltres} aria-controls="filtres-plus"
            onClick={() => setPlusDeFiltres((v) => !v)}>
            {plusDeFiltres ? t('Moins de filtres') : `${t('Plus de filtres')}${nbActifs ? ` (${nbActifs})` : ''}`}
          </button>
          <div className={`filtres-plus${plusDeFiltres ? ' ouvert' : ''}`} id="filtres-plus">
          <Field label={t('Catégorie')} name="categorie" as="select" value={filters.categorie || ''} onChange={setFilter}>
            <option value="">{t('Toutes')}</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{t(c.nom)}</option>)}
          </Field>
          </div>
        </div>
        <div className={`filtres-plus${plusDeFiltres ? ' ouvert' : ''}`}>
        <div className="grid-2">
          <Field label={t('Ville')} name="ville" value={filters.ville || ''} onChange={setFilter} />
          <div className="grid-2">
            <Field label={t('Prix min.')} name="prix_min" type="number" min="0" value={filters.prix_min || ''} onChange={setFilter} />
            <Field label={t('Prix max.')} name="prix_max" type="number" min="0" value={filters.prix_max || ''} onChange={setFilter} />
          </div>
        </div>
        <DatePicker
          debut={filters.date_debut || ''}
          fin={filters.date_fin || ''}
          labelDebut={t('Disponible du')} labelFin={t('Au')} obligatoire={false}
          onChange={({ date_debut, date_fin }) => {
            const next = new URLSearchParams(params)
            for (const [k, v] of [['date_debut', date_debut], ['date_fin', date_fin]]) { if (v) next.set(k, v); else next.delete(k) }
            next.delete('page')
            setParams(next)
          }}
        />
        </div>
      </div>
      {!params.toString() && <PourVous />}
      {data && data.results.length > 0 && <h2 className="annonce-liste-titre">{params.toString() ? (data.count > 1 ? t('{n} résultats', { n: data.count }) : t('{n} résultat', { n: data.count })) : t('Tous les objets')}</h2>}
      {data === null ? <p className="muted">{t('Chargement…')}</p>
        : data.results.length === 0 ? <div className="empty"><h3>{t('Aucun objet pour le moment')}</h3><p>{t('Lancez')} <code>python manage.py seed_reservations</code> {t('pour créer des annonces de démonstration.')}</p></div>
        : (
          <>
          <div className="annonce-grid">
            {data.results.map((a) => (
              <Link key={a.id} to={`/annonces/${a.id}`} className="card annonce-card">
                {a.photos?.[0] ? <img className="annonce-cover" src={a.photos[0].image} alt="" /> : <div className="annonce-cover placeholder">RENTILI</div>}
                {a.categorie && <span className="tag">{t(a.categorie.nom)}</span>}
                <h3>{a.titre}</h3>
                <span className="muted small">{a.ville} · {t('proposé par {nom}', { nom: a.proprietaire.display_name })}</span>
                <span className="prix">{dt(a.prix_jour)} <span className="muted small">{t('/ jour')}</span></span>
              </Link>
            ))}
          </div>
          {data.count > data.results.length && <div className="pager">
            {data.previous && <button className="btn ghost" onClick={() => chargerPage(Math.max(1, Number(params.get('page') || 1) - 1))}>{t('Précédent')}</button>}
            <span className="muted small">{t('Page {n}', { n: params.get('page') || 1 })}</span>
            {data.next && <button className="btn ghost" onClick={() => chargerPage(Number(params.get('page') || 1) + 1)}>{t('Suivant')}</button>}
          </div>}
          </>
        )}
    </div>
  )
}
