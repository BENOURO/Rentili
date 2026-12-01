/** US19 — Ce que disent les locataires : répartition des sentiments détectés par l'IA. */
export default function SentimentResume({ resume, titre = 'Ce que disent les locataires' }) {
  if (!resume || !resume.total) return null
  const pct = (n) => `${(100 * n) / resume.total}%`
  return (
    <div style={{ marginTop: 18 }}>
      <div className="row between"><h3 style={{ margin: 0 }}>{titre}</h3><span className="ia-chip">Analyse IA</span></div>
      <div className="senti-bar" aria-hidden="true">
        <span className="p" style={{ width: pct(resume.positif) }} />
        <span className="n" style={{ width: pct(resume.neutre) }} />
        <span className="m" style={{ width: pct(resume.negatif) }} />
      </div>
      <p className="small muted" style={{ margin: 0 }}>
        {resume.note_moyenne && <><b style={{ color: 'var(--ink)' }}>{resume.note_moyenne} / 5</b> · </>}
        {resume.total} avis : {resume.positif} positif{resume.positif > 1 ? 's' : ''}, {resume.neutre} neutre{resume.neutre > 1 ? 's' : ''}, {resume.negatif} négatif{resume.negatif > 1 ? 's' : ''}
      </p>
    </div>
  )
}

const SENTIMENTS = { POSITIF: 'Positif', NEUTRE: 'Neutre', NEGATIF: 'Négatif' }

export function SentimentBadge({ value }) {
  if (!value) return null
  return <span className={`senti ${value}`} title="Sentiment détecté automatiquement">{SENTIMENTS[value]}</span>
}
