import { useEffect, useMemo, useState } from 'react'
import { SqLignes } from '../../components/Squelettes'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../../api/client'
import { useT } from '../../i18n'
import { STATUTS } from './format'
import ReservationCard from './ReservationCard'
import Porte from '../../components/porte/Porte'
import './reservations.css'

const VUES = {
  envoyees: {
    role: 'locataire', titre: 'Mes demandes', aide: 'Les objets que vous louez auprès des autres membres.',
    vide: "Vous n'avez encore rien réservé.", videAide: 'Trouvez un objet près de chez vous et envoyez une demande au propriétaire.',
    cta: { to: '/annonces', label: 'Parcourir les objets' },
  },
  recues: {
    role: 'proprietaire', titre: 'Demandes reçues', aide: 'Les demandes des membres qui veulent louer vos objets.',
    vide: "Personne n'a encore demandé vos objets.", videAide: 'Publiez un objet : les demandes de location apparaîtront ici.',
    cta: { to: '/annonces/publier', label: 'Publier un objet' },
  },
}

// « En cours et à venir » d'abord, puis l'historique
const ACTIVES = ['EN_ATTENTE', 'ACCEPTEE']
const parDate = (a, b) => (a.date_debut < b.date_debut ? -1 : a.date_debut > b.date_debut ? 1 : 0)

function IconeVide() {
  return (
    <svg className="resa-vide-ico" viewBox="0 0 48 48" aria-hidden="true">
      <rect x="7" y="10" width="34" height="31" rx="5" />
      <path d="M7 19h34M16 6v8M32 6v8M18 29l4 4 8-8" />
    </svg>
  )
}

/** US23 — Consulter mes réservations (envoyées en tant que locataire, reçues en tant que propriétaire) et leur statut. */
export default function MesReservationsPage() {
  const t = useT()
  const [params, setParams] = useSearchParams()
  const vue = params.get('vue') === 'recues' ? 'recues' : 'envoyees'
  const statut = STATUTS[params.get('statut')] ? params.get('statut') : ''
  const [listes, setListes] = useState({ envoyees: null, recues: null })

  // On charge les deux rôles une fois : compteurs sur les onglets et filtres instantanés
  useEffect(() => {
    let actif = true
    for (const [k, v] of Object.entries(VUES)) {
      api(`/reservations/?role=${v.role}`)
        .then((d) => actif && setListes((l) => ({ ...l, [k]: Array.isArray(d) ? d : d.results || [] })))
        .catch(() => actif && setListes((l) => ({ ...l, [k]: [] })))
    }
    return () => { actif = false }
  }, [])

  const list = listes[vue]
  const choisir = (v, s = '') => setParams(s ? { vue: v, statut: s } : { vue: v })
  const remplacer = (r) => setListes((l) => ({ ...l, [vue]: l[vue].map((x) => (x.id === r.id ? r : x)) }))

  const compte = useMemo(() => {
    const c = {}
    for (const r of list || []) c[r.statut] = (c[r.statut] || 0) + 1
    return c
  }, [list])
  const aTraiter = (listes.recues || []).filter((r) => r.statut === 'EN_ATTENTE').length

  const visibles = (list || []).filter((r) => !statut || r.statut === statut)
  // les demandes qui attendent une réponse de votre part passent en premier
  const aRepondre = (r) => (r.actions?.accepter ? 0 : 1)
  const actives = visibles.filter((r) => ACTIVES.includes(r.statut)).sort((a, b) => aRepondre(a) - aRepondre(b) || parDate(a, b))
  const passees = visibles.filter((r) => !ACTIVES.includes(r.statut)).sort((a, b) => parDate(b, a))
  const carte = (r) => <ReservationCard key={r.id} resa={r} onChange={remplacer} />

  return (
    <div className="wrap page">
      <div className="page-head">
        <div>
          <h1>{t('Mes réservations')}</h1>
          <p className="muted" style={{ margin: 0 }}>{t('Suivez vos demandes et gérez celles que vous recevez pour vos objets.')}</p>
        </div>
        <Link className="btn" to="/annonces">{t('Réserver un objet')}</Link>
      </div>

      <div className="resa-onglets" role="tablist" aria-label={t('Type de réservations')}>
        {Object.entries(VUES).map(([k, v]) => {
          const n = listes[k]?.length
          return (
            <button key={k} role="tab" aria-selected={vue === k} className={vue === k ? 'on' : ''} onClick={() => choisir(k)}>
              <Porte couleur={k === 'recues' ? 'ocre' : 'bleu'} graine={k === 'recues' ? 5 : 17} ouverte={vue === k} />
              <span className="resa-onglet-mot"><span className="resa-onglet-titre">
                {t(v.titre)}
                {n != null && <span className="resa-compte">{n}</span>}
                {k === 'recues' && aTraiter > 0 && <span className="resa-pastille" title={t('{n} à traiter', { n: aTraiter })}>{aTraiter}</span>}
              </span>
              <span className="resa-onglet-aide">{t(v.aide)}</span></span>
            </button>
          )
        })}
      </div>

      {vue === 'recues' && aTraiter > 0 && statut !== 'EN_ATTENTE' && (
        <div className="resa-a-traiter" role="status">
          <span className="resa-a-traiter-point" aria-hidden="true" />
          <span>
            <b>{aTraiter > 1 ? t('{n} demandes attendent votre réponse', { n: aTraiter }) : t('1 demande attend votre réponse')}</b>
          </span>
          <button type="button" className="btn sm" onClick={() => choisir('recues', 'EN_ATTENTE')}>{t('Voir les demandes')}</button>
        </div>
      )}

      {list && list.length > 0 && (
        <div className="filtres" role="group" aria-label={t('Filtrer par statut')}>
          <button className={!statut ? 'on' : ''} aria-pressed={!statut} onClick={() => choisir(vue)}>
            {t('Toutes')} <span className="filtre-n">{list.length}</span>
          </button>
          {Object.entries(STATUTS).filter(([k]) => compte[k] || statut === k).map(([k, s]) => (
            <button key={k} className={statut === k ? 'on' : ''} aria-pressed={statut === k} onClick={() => choisir(vue, k)}>
              <span className={`filtre-point ${s.cls}`} aria-hidden="true" />{t(s.label)} <span className="filtre-n">{compte[k] || 0}</span>
            </button>
          ))}
        </div>
      )}

      {list === null ? <SqLignes />
        : list.length === 0 ? (
          <div className="empty resa-vide">
            <IconeVide />
            <h3>{t(VUES[vue].vide)}</h3>
            <p>{t(VUES[vue].videAide)}</p>
            <Link className="btn" to={VUES[vue].cta.to}>{t(VUES[vue].cta.label)}</Link>
          </div>
        )
        : visibles.length === 0 ? (
          <div className="empty resa-vide">
            <h3>{t('Aucune réservation avec ce statut')}</h3>
            <button type="button" className="btn ghost" onClick={() => choisir(vue)}>{t('Voir toutes les réservations')}</button>
          </div>
        )
        : (
          <>
            {actives.length > 0 && (
              <section className="resa-section">
                {!statut && <h2 className="resa-section-titre">{t('En cours et à venir')} <span>{actives.length}</span></h2>}
                <div className="resa-list">{actives.map(carte)}</div>
              </section>
            )}
            {passees.length > 0 && (
              <section className="resa-section">
                {!statut && <h2 className="resa-section-titre">{t('Historique')} <span>{passees.length}</span></h2>}
                <div className="resa-list">{passees.map(carte)}</div>
              </section>
            )}
          </>
        )}
    </div>
  )
}
