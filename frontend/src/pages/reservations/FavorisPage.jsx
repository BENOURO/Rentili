import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api/client'
import CoeurFavori from '../../components/CoeurFavori'
import { chargerFavoris, favorisPrets, useFavoris } from '../../components/favoris'
import { SqCartes } from '../../components/Squelettes'
import { useT } from '../../i18n'
import { dt } from './format'
import './reservations.css'

/** Mes favoris : les objets mis de côté avec le cœur. Retirer un cœur le fait disparaître de la liste. */
export default function FavorisPage() {
  const t = useT()
  const [data, setData] = useState(null)
  const favoris = useFavoris()
  useEffect(() => { chargerFavoris(); api('/reservations/favoris/').then(setData).catch(() => setData({ results: [] })) }, [])
  // un cœur retiré ici fait disparaître l'objet de la liste
  const liste = data ? data.results.filter((a) => !favorisPrets() || favoris.has(a.id)) : null

  return (
    <div className="wrap page">
      <div className="page-head"><div><h1>{t('Mes favoris')}</h1><p className="muted" style={{ margin: 0 }}>{t('Les objets que vous avez mis de côté avec le cœur.')}</p></div></div>
      {liste === null ? <SqCartes n={4} />
        : liste.length === 0 ? (
          <div className="empty">
            <h3>{t('Aucun favori pour le moment')}</h3>
            <p>{t('Touchez le cœur sur un objet pour le retrouver ici.')}</p>
            <Link className="btn" to="/annonces">{t('Parcourir les objets')}</Link>
          </div>
        ) : (
          <div className="annonce-grid">
            {liste.map((a) => (
              <Link key={a.id} to={`/annonces/${a.id}`} className="card annonce-card">
                <CoeurFavori annonce={a} />
                {a.photos?.[0] ? <img className="annonce-cover" src={a.photos[0].image} alt="" style={{ viewTransitionName: `photo-annonce-${a.id}` }} /> : <div className="annonce-cover placeholder">RENTILI</div>}
                <span className="annonce-etiquettes">
                  {a.categorie && <span className="tag">{t(a.categorie.nom)}</span>}
                  {a.libre_aujourdhui && <span className="dispo-auj">{t("Dispo aujourd'hui")}</span>}
                </span>
                <h3>{a.titre}</h3>
                <span className="muted small">{a.ville} · {t('proposé par {nom}', { nom: a.proprietaire.display_name })}</span>
                <span className="prix">{dt(a.prix_jour)} <span className="muted small">{t('/ jour')}</span></span>
              </Link>
            ))}
          </div>
        )}
    </div>
  )
}
