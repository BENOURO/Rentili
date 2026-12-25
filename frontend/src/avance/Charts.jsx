/** Petits graphiques SVG sans bibliothèque (barres historiques + prévision en pointillé). */

const court = (iso) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })

export function BarresPrevision({ semaines, valeurs, semainesPrevues = [], prevision = [], hauteur = 160 }) {
  const toutes = [...valeurs, ...prevision]
  const max = Math.max(1, Math.ceil(Math.max(...toutes)))
  const n = toutes.length
  const L = 480, pad = 24, bas = hauteur - 22
  const larg = (L - pad) / n
  const y = (v) => bas - (v / max) * (bas - 10)
  const etiquettes = [...semaines, ...semainesPrevues]
  return (
    <>
      <svg className="chart" viewBox={`0 0 ${L} ${hauteur}`} role="img" aria-label="Demandes par semaine et prévision">
        <line x1={pad} x2={L} y1={bas} y2={bas} stroke="var(--trait)" />
        <text x={0} y={y(max) + 4}>{max}</text>
        <text x={0} y={bas}>0</text>
        {toutes.map((v, i) => {
          const futur = i >= valeurs.length
          return (
            <g key={i}>
              <rect x={pad + i * larg + 3} y={y(v)} width={larg - 6} height={Math.max(0, bas - y(v))} rx="3"
                fill={futur ? 'none' : 'var(--bleu)'} stroke={futur ? 'var(--bougain)' : 'none'} strokeDasharray={futur ? '4 3' : undefined}
                strokeWidth="1.5"><title>{`${court(etiquettes[i])} : ${v}${futur ? ' (prévu)' : ''}`}</title></rect>
              {(i % 2 === 0 || futur) && <text x={pad + i * larg + larg / 2} y={hauteur - 6} textAnchor="middle">{court(etiquettes[i])}</text>}
            </g>
          )
        })}
      </svg>
      {prevision.length > 0 && <div className="legend"><span><i style={{ background: 'var(--bleu)' }} />Demandes réelles</span>
        <span><i style={{ border: '1.5px dashed var(--bougain)' }} />Prévision (4 semaines)</span></div>}
    </>
  )
}
