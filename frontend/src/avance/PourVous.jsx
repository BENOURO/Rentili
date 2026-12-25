import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import CarteAnnonce from '../pages/reservations/CarteAnnonce'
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
        {user && <Link className="small" to="/profil/preferences">{t('Mes préférences')}</Link>}
      </div>
      <div className="reco-grid">{data.results.map((a) => <CarteAnnonce key={a.id} annonce={a} raison={a.raisons[0]} />)}</div>
    </section>
  )
}
