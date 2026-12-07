import { useEffect, useState } from 'react'
import { reagirMascotte } from '../../components/evenements'
import { useT } from '../../i18n'
import { aujourdhui } from './format'

const jour = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d) }
const ecart = (a, b) => Math.round((jour(b) - jour(a)) / 86400000)
const CLE = 'rentili.tampons'

/** Où en est la location : Demandée → Acceptée → En cours → Rendue. La ligne se remplit jusqu'à l'étape actuelle. */
export function SuiviResa({ resa }) {
  const t = useT()
  const [plein, setPlein] = useState(0)
  const auj = aujourdhui()
  let etape = 0
  if (resa.statut === 'ACCEPTEE') etape = auj < resa.date_debut ? 1 : 2
  if (resa.statut === 'TERMINEE') etape = 3
  useEffect(() => { const id = requestAnimationFrame(() => requestAnimationFrame(() => setPlein(etape))); return () => cancelAnimationFrame(id) }, [etape])
  if (resa.statut === 'REFUSEE' || resa.statut === 'ANNULEE') return null
  const etapes = [t('Demandée'), t('Acceptée'), t('En cours'), t('Rendue')]
  return (
    <ol className="suivi" aria-label={t('Étape : {e}', { e: etapes[etape] })} style={{ '--avance': plein / 3 }}>
      <span className="suivi-rail" aria-hidden="true"><span /></span>
      {etapes.map((e, i) => (
        <li key={e} className={`${i <= plein ? 'fait' : ''}${i === etape ? ' actuelle' : ''}`} style={{ transitionDelay: `${0.25 + i * 0.3}s` }}
          aria-current={i === etape ? 'step' : undefined}>
          <span className="suivi-point" aria-hidden="true" />{e}
        </li>
      ))}
    </ol>
  )
}

/** Compte à rebours en tuiles qui basculent comme un tableau d'aéroport : « J-3 », ou les jours avant le retour. */
export function CompteRebours({ resa }) {
  const t = useT()
  if (resa.statut !== 'ACCEPTEE') return null
  const auj = aujourdhui()
  let texte, legende
  if (auj < resa.date_debut) {
    const n = ecart(auj, resa.date_debut)
    texte = `J-${n}`
    legende = n === 1 ? t('La location commence demain') : t('avant le début de la location')
  } else if (auj <= resa.date_fin) {
    const n = ecart(auj, resa.date_fin)
    texte = n === 0 ? t('AUJ.') : `J-${n}`
    legende = n === 0 ? t("Retour prévu aujourd'hui") : t('avant le retour')
  } else return null
  return (
    <div className="rebours" role="timer" aria-label={`${texte} ${legende}`}>
      <span className="rebours-tuiles" aria-hidden="true">
        {[...texte].map((c, i) => <span key={`${i}${c}`} className={`tuile${c === '-' ? ' tiret' : ''}`} style={{ animationDelay: `${i * 0.12}s` }}>{c}</span>)}
      </span>
      <span className="muted small">{legende}</span>
    </div>
  )
}

function lireVus() { try { return JSON.parse(localStorage.getItem(CLE) || '{}') } catch { return {} } }

/** Tampon « ACCEPTÉE » / « REFUSÉE » sur la carte. Il s'abat (avec un petit choc) la première fois qu'on le voit. */
export function Tampon({ resa, proprio }) {
  const t = useT()
  const [frappe, setFrappe] = useState(false)
  const visible = resa.statut === 'ACCEPTEE' || resa.statut === 'REFUSEE'
  useEffect(() => {
    if (!visible) return undefined
    const vus = lireVus()
    const deja = vus[resa.id] === resa.statut
    vus[resa.id] = resa.statut
    try { localStorage.setItem(CLE, JSON.stringify(vus)) } catch { /* ignoré */ }
    if (deja) return undefined
    const id = window.setTimeout(() => {
      setFrappe(true)
      if (!proprio) {
        reagirMascotte(resa.statut === 'ACCEPTEE'
          ? { state: 'celebrate', face: 'heart-eyes', message: t('Ta demande pour « {titre} » est acceptée !', { titre: resa.annonce.titre }) }
          : { state: 'sad', face: 'teary', message: t('Dommage… on trouve un autre objet ?') })
      }
    }, 250)
    return () => window.clearTimeout(id)
  }, [visible, resa.id, resa.statut, resa.annonce.titre, proprio, t])
  if (!visible) return null
  return (
    <span className={`tampon ${resa.statut === 'ACCEPTEE' ? 'accepte' : 'refuse'}${frappe ? ' frappe' : ''}`} aria-hidden="true">
      {resa.statut === 'ACCEPTEE' ? t('ACCEPTÉE') : t('REFUSÉE')}
    </span>
  )
}
