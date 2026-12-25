import { useT } from '../i18n'

/** US19 — Ce que disent les locataires : répartition des sentiments détectés par l'IA. */
export default function SentimentResume({ resume, titre = 'Ce que disent les locataires' }) {
  const t = useT()
  if (!resume || !resume.total) return null
  const pct = (n) => `${(100 * n) / resume.total}%`
  return (
    <div style={{ marginTop: 18 }}>
      <div className="row between"><h3 style={{ margin: 0 }}>{t(titre)}</h3><span className="ia-chip">{t('Analyse IA')}</span></div>
      <div className="senti-bar" aria-hidden="true">
        <span className="p" style={{ width: pct(resume.positif) }} />
        <span className="n" style={{ width: pct(resume.neutre) }} />
        <span className="m" style={{ width: pct(resume.negatif) }} />
      </div>
      <p className="small muted" style={{ margin: 0 }}>
        {resume.note_moyenne && <><b style={{ color: 'var(--encre)' }}>{t('{n} sur 5', { n: resume.note_moyenne })}</b>, </>}
        {t('{n} avis', { n: resume.total })} ({t('positifs : {p}, neutres : {q}, négatifs : {r}', { p: resume.positif, q: resume.neutre, r: resume.negatif })})
      </p>
    </div>
  )
}

const SENTIMENTS = { POSITIF: 'Positif', NEUTRE: 'Neutre', NEGATIF: 'Négatif' }

export function SentimentBadge({ value }) {
  const t = useT()
  if (!value) return null
  return <span className={`senti ${value}`} title={t('Sentiment détecté automatiquement')}>{t(SENTIMENTS[value])}</span>
}
