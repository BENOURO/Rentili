import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import './DatePicker.css'
import { useLocale, useT } from '../i18n'

/*
 * Choix d'une période dans un calendrier qui s'ouvre au clic (plus rien à taper).
 * - Les jours avant aujourd'hui (date du PC) ne sont pas cliquables.
 * - Les périodes déjà réservées ou bloquées par le propriétaire sont barrées.
 * - 1er clic : date de début ; 2e clic : date de fin. Une période ne peut pas enjamber un jour pris.
 * Les dates sont des chaînes 'AAAA-MM-JJ' en heure locale, comme le reste du module.
 */

// noms des jours et des mois dans la langue choisie (le 1er janvier 2024 est un lundi)
const joursSemaine = (locale, format) => Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(locale, { weekday: format }).format(new Date(2024, 0, 1 + i)))

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const lireIso = (s) => { const [y, m, j] = s.split('-').map(Number); return new Date(y, m - 1, j) }

/** Grille du mois (semaines du lundi au dimanche), null pour les cases vides. */
function grille(annee, mois) {
  const premier = new Date(annee, mois, 1)
  const decalage = (premier.getDay() + 6) % 7
  const nb = new Date(annee, mois + 1, 0).getDate()
  const cases = Array.from({ length: decalage }, () => null)
  for (let j = 1; j <= nb; j += 1) cases.push(new Date(annee, mois, j))
  while (cases.length % 7) cases.push(null)
  return cases
}

/** La colonne `position: sticky` qui contient l'élément, s'il y en a une. */
function colonneCollee(el) {
  for (let n = el; n && n !== document.body; n = n.parentElement) if (getComputedStyle(n).position === 'sticky') return n
  return null
}

/** Déplace la colonne en glissant : `changer` modifie sa place, on part visuellement de l'ancienne. Note de combien elle est montée. */
function glisser(colonne, changer, reduit) {
  const avant = colonne.getBoundingClientRect().top
  changer()
  const ecart = avant - colonne.getBoundingClientRect().top
  colonne.dataset.glisse = ecart
  if (Math.abs(ecart) > 1 && !reduit) colonne.animate([{ transform: `translateY(${ecart}px)` }, { transform: 'none' }], { duration: 340, easing: 'cubic-bezier(.3, 0, .1, 1)' })
}

export default function DatePicker({ debut, fin, onChange, indisponibles = [], errors, labelDebut, labelFin, obligatoire = true }) {
  const t = useT()
  const locale = useLocale()
  const court = new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'short' })
  const affiche = (s) => (s ? court.format(lireIso(s)) : t('Choisir'))
  const JOURS = joursSemaine(locale, 'short')
  const JOURS_LONGS = joursSemaine(locale, 'long')
  const nomMois = (a, m) => new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(new Date(a, m, 1))
  labelDebut = labelDebut || t('Du')
  labelFin = labelFin || t('Au')
  const today = iso(new Date())
  const [ouvert, setOuvert] = useState(null) // null | 'debut' | 'fin'
  const depart = lireIso(debut || today)
  const [vue, setVue] = useState({ a: depart.getFullYear(), m: depart.getMonth() })
  const [survol, setSurvol] = useState(null)
  const boite = useRef(null), calendrier = useRef(null)

  // écran bas : le calendrier s'ouvrirait sous le bord. La page, ou la colonne qui reste collée à l'écran, remonte juste assez
  const visible = ouvert !== null
  useLayoutEffect(() => {
    if (!visible) return undefined
    const reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const bas = window.innerHeight - (window.innerWidth <= 760 ? 80 : 14) // au-dessus de la barre du téléphone
    const manque = () => boite.current.getBoundingClientRect().bottom + calendrier.current.offsetHeight + 4 - bas
    const m = manque()
    if (m <= 0) return undefined
    const colonne = colonneCollee(boite.current)
    if (colonne) glisser(colonne, () => { colonne.style.top = `${parseFloat(getComputedStyle(colonne).top) - m}px` }, reduit)
    const reste = colonne ? m - (colonne.dataset.glisse || 0) : m
    if (reste > 1) window.scrollBy({ top: reste, behavior: reduit ? 'auto' : 'smooth' })
    return () => { if (colonne) glisser(colonne, () => { colonne.style.top = '' }, reduit) }
  }, [visible])

  // fermer au clic dehors ou avec Échap
  useEffect(() => {
    if (!ouvert) return undefined
    const dehors = (e) => { if (boite.current && !boite.current.contains(e.target)) setOuvert(null) }
    const echap = (e) => { if (e.key === 'Escape') setOuvert(null) }
    document.addEventListener('mousedown', dehors)
    document.addEventListener('keydown', echap)
    return () => { document.removeEventListener('mousedown', dehors); document.removeEventListener('keydown', echap) }
  }, [ouvert])

  const pris = (j) => indisponibles.some((p) => j >= p.date_debut && j <= p.date_fin)
  // en choisissant la fin : impossible de dépasser le premier jour pris après le début
  const limite = ouvert === 'fin' && debut
    ? indisponibles.map((p) => p.date_debut).filter((d) => d > debut).sort()[0] || null
    : null
  const desactive = (j) => j < today || pris(j) || (ouvert === 'fin' && debut && limite && j >= limite)

  const ouvrir = (champ) => {
    const ref = lireIso((champ === 'fin' ? fin || debut : debut) || today)
    setVue({ a: ref.getFullYear(), m: ref.getMonth() })
    setOuvert(ouvert === champ ? null : champ)
  }

  const choisir = (j) => {
    if (ouvert === 'debut' || !debut || j < debut) {
      onChange({ date_debut: j, date_fin: fin && fin >= j && !indisponibles.some((p) => p.date_debut > j && p.date_debut <= fin) ? fin : '' })
      setOuvert('fin')
    } else {
      onChange({ date_debut: debut, date_fin: j })
      setOuvert(null)
    }
  }

  const changerMois = (pas) => setVue(({ a, m }) => { const d = new Date(a, m + pas, 1); return { a: d.getFullYear(), m: d.getMonth() } })
  const auDebut = vue.a === new Date().getFullYear() && vue.m === new Date().getMonth()
  const finVisuelle = fin || (ouvert === 'fin' && debut && survol && survol >= debut ? survol : '')

  const erreurs = [...(errors?.date_debut || []), ...(errors?.date_fin || [])]

  return (
    <div className="dp" ref={boite}>
      <div className="grid-2">
        {[['debut', labelDebut, debut], ['fin', labelFin, fin]].map(([champ, label, valeur]) => (
          <div className="field" key={champ}>
            <span className="dp-label" id={`dp-${champ}`}>{label}{obligatoire && <span className="req"> *</span>}</span>
            <button
              type="button"
              className={`input dp-champ${ouvert === champ ? ' actif' : ''}${valeur ? '' : ' vide'}`}
              aria-labelledby={`dp-${champ}`}
              aria-haspopup="dialog"
              aria-expanded={ouvert === champ}
              onClick={() => ouvrir(champ)}
            >
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>
              {affiche(valeur)}
            </button>
          </div>
        ))}
      </div>
      {erreurs.map((m) => <div className="err" key={m}>{m}</div>)}

      {ouvert && (
        <div className="dp-pop" ref={calendrier} role="dialog" aria-label={ouvert === 'debut' ? t('Choisir la date de début') : t('Choisir la date de fin')}>
          <div className="dp-tete">
            <button type="button" className="dp-nav" onClick={() => changerMois(-1)} disabled={auDebut} aria-label={t('Mois précédent')}>‹</button>
            <span className="dp-mois">{nomMois(vue.a, vue.m)}</span>
            <button type="button" className="dp-nav" onClick={() => changerMois(1)} aria-label={t('Mois suivant')}>›</button>
          </div>
          <p className="dp-consigne">{ouvert === 'debut' ? t('Choisissez le premier jour') : t('Choisissez le dernier jour')}</p>
          <div className="dp-grille" role="grid" onMouseLeave={() => setSurvol(null)}>
            {JOURS.map((j, i) => <span key={j} className="dp-jsem" title={JOURS_LONGS[i]}>{j}</span>)}
            {grille(vue.a, vue.m).map((d, i) => {
              if (!d) return <span key={`v${i}`} />
              const j = iso(d)
              const off = desactive(j)
              const classes = ['dp-jour']
              if (j === today) classes.push('auj')
              if (pris(j)) classes.push('pris')
              if (j === debut) classes.push('debut')
              if (j === finVisuelle) classes.push('fin')
              if (debut && finVisuelle && j > debut && j < finVisuelle) classes.push('dans')
              return (
                <button
                  key={j}
                  type="button"
                  className={classes.join(' ')}
                  disabled={off}
                  aria-label={`${court.format(d)}${pris(j) ? `, ${t('indisponible')}` : ''}`}
                  aria-pressed={j === debut || j === fin}
                  onMouseEnter={() => setSurvol(j)}
                  onClick={() => choisir(j)}
                >
                  {d.getDate()}
                </button>
              )
            })}
          </div>
          <div className="dp-legende">
            <span><i className="l-auj" /> {t("Aujourd'hui")}</span>
            {indisponibles.length > 0 && <span><i className="l-pris" /> {t('Déjà pris')}</span>}
            {(debut || fin) && <button type="button" className="dp-effacer" onClick={() => { onChange({ date_debut: '', date_fin: '' }); setOuvert('debut') }}>{t('Effacer')}</button>}
          </div>
        </div>
      )}
    </div>
  )
}
