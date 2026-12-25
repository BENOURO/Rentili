import { useState } from 'react'
import { useT } from '../../i18n'

/** L'étoile à huit branches des portes et des carreaux. */
const ETOILE = Array.from({ length: 16 }, (_, i) => {
  const r = i % 2 ? 6.7 : 11.6, a = (i / 16) * Math.PI * 2 - Math.PI / 2
  return `${(12 + r * Math.cos(a)).toFixed(2)},${(12 + r * Math.sin(a)).toFixed(2)}`
}).join(' ')

/** Une note de 1 à 5. En mode `interactive`, les étoiles s'allument sous la souris avant même le clic. */
export default function StarRating({ rating, interactive = false, onChange }) {
  const t = useT()
  const [survol, setSurvol] = useState(0)
  const montre = survol || Math.round(rating)
  const etoile = <svg viewBox="0 0 24 24" aria-hidden="true"><polygon points={ETOILE} /></svg>
  if (!interactive) {
    return <span className="stars" role="img" aria-label={t('Note : {n} sur 5', { n: rating })}>{[1, 2, 3, 4, 5].map((n) => <span key={n} className={n <= montre ? 'star active' : 'star'}>{etoile}</span>)}</span>
  }
  return (
    <div className="stars grandes" role="radiogroup" aria-label={t('Votre note')} onMouseLeave={() => setSurvol(0)}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button type="button" key={n} role="radio" aria-checked={n === rating} className={n <= montre ? 'star active' : 'star'}
          onMouseEnter={() => setSurvol(n)} onClick={() => onChange(n)} aria-label={n > 1 ? t('{n} étoiles', { n }) : t('1 étoile')}>{etoile}</button>
      ))}
    </div>
  )
}
