import { useEffect, useState } from 'react'
import { SqLignes } from '../../components/Squelettes'
import { useSearchParams } from 'react-router-dom'
import { api } from '../../api/client'
import MemberCard from './MemberCard'
import { useT } from '../../i18n'

/** Liste des membres : accès aux profils publics (US05). */
export default function MembersPage() {
  const t = useT()
  const [params, setParams] = useSearchParams()
  const page = Number(params.get('page') || 1)
  const [data, setData] = useState(null)

  useEffect(() => {
    api(`/users/?page=${page}`).then(setData).catch(() => setData({ count: 0, results: [] }))
  }, [page])

  const pages = data ? Math.max(1, Math.ceil(data.count / 12)) : 1
  const go = (p) => setParams({ page: String(p) })

  return (
    <div className="wrap page">
      <div className="page-head">
        <div><h1>{t('Membres')}</h1><p className="muted" style={{ margin: 0 }}>{t("Chacun a sa porte. Frappez avant de louer ou de prêter un objet.")}{data?.count > 0 && ` ${data.count > 1 ? t('{n} membres.', { n: data.count }) : t('1 membre.')}`}</p></div>
      </div>
      {data === null ? <SqLignes n={6} />
        : data.results.length === 0 ? <div className="empty"><h3>{t('Aucun membre pour le moment')}</h3></div>
        : (
          <>
                        <div className="member-grid">{data.results.map((m) => <MemberCard key={m.id} member={m} />)}</div>
            {pages > 1 && (
              <div className="pager">
                {page > 1 && <button className="btn ghost sm" onClick={() => go(page - 1)}>{t('Précédent')}</button>}
                <span className="muted small">{t('Page {n}', { n: `${page} / ${pages}` })}</span>
                {page < pages && <button className="btn ghost sm" onClick={() => go(page + 1)}>{t('Suivant')}</button>}
              </div>
            )}
          </>
        )}
    </div>
  )
}
