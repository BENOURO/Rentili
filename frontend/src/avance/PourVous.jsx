import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import { dt } from '../pages/reservations/format'
import { useT } from '../i18n'

/** US12 — Recommandations personnalisées, avec la raison de chaque proposition (rangée compacte au-dessus de la liste). */
export default function PourVous() {
  const { user } = useAuth()
  const t = useT()
  const [data, setData] = useState(null)
  useEffect(() => { api('/ia/recommandations/?limite=4').then(setData).catch(() => setData(null)) }, [user])
  if (!data || data.results.length === 0) return null
  return (
    <section className="reco">
      <div className="reco-head">
        <h2>{data.personnalise ? t('Pour vous') : t('Les plus appréciés')}</h2>
        <span className="ia-chip">{t("Recommandé par l'IA")}</span>
        {user && <Link className="small muted" to="/profil/preferences" style={{ marginInlineStart: 'auto' }}>{t('Mes préférences')}</Link>}
      </div>
      <div className="reco-grid">
        {data.results.map((a) => (
          <Link key={a.id} to={`/annonces/${a.id}`} className="card reco-carte">
            {a.photos?.[0] ? <img src={a.photos[0].image} alt="" loading="lazy" /> : <span className="reco-vide" />}
            <span style={{ minWidth: 0 }}>
              <b>{a.titre}</b>
              <span className="muted">{a.ville} · {dt(a.prix_jour)} {t('/ jour')}</span>
              {a.raisons[0] && <ul className="reasons"><li>{a.raisons[0]}</li></ul>}
            </span>
          </Link>
        ))}
      </div>
    </section>
  )
}
