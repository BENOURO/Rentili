import './Squelettes.css'

/* Squelettes de chargement : la forme de la page apparaît tout de suite et scintille pendant que les données arrivent. */
const Barre = ({ l = '100%', h = 12, style }) => <span className="sq sq-barre" style={{ width: l, height: h, ...style }} />

/** Grille de cartes d'objets (liste des objets, favoris). */
export function SqCartes({ n = 8 }) {
  return (
    <div className="grid" aria-busy="true" aria-label="Chargement">
      {Array.from({ length: n }, (_, k) => (
        <div key={k} className="card sq-carte" style={{ '--i': k }} aria-hidden="true">
          <span className="sq sq-image" />
          <div className="sq-corps"><Barre l="35%" h={16} /><Barre l="80%" h={14} /><Barre l="55%" /><Barre l="40%" h={18} style={{ marginTop: 6 }} /></div>
        </div>
      ))}
    </div>
  )
}

/** Page d'un objet. */
export function SqAnnonce() {
  return (
    <div className="wrap page sq-annonce" aria-busy="true" aria-label="Chargement">
      <div aria-hidden="true">
        <Barre l="120px" />
        <span className="sq sq-photo" />
        <Barre l="60%" h={30} style={{ marginTop: 18 }} /><Barre l="35%" />
        <div className="sq-ligne">{[0, 1, 2].map((k) => <span key={k} className="sq sq-case" />)}</div>
        <Barre /><Barre l="90%" /><Barre l="70%" />
      </div>
      <div aria-hidden="true" className="card sq-cote"><Barre l="50%" h={20} /><span className="sq sq-champ" /><span className="sq sq-champ" /><span className="sq sq-bouton" /></div>
    </div>
  )
}

/** Liste de lignes (réservations, membres, conversations). */
export function SqLignes({ n = 4 }) {
  return (
    <div className="sq-lignes" aria-busy="true" aria-label="Chargement">
      {Array.from({ length: n }, (_, k) => (
        <div key={k} className="card sq-rangee" style={{ '--i': k }} aria-hidden="true">
          <span className="sq sq-vignette" />
          <div className="sq-corps"><Barre l="45%" h={16} /><Barre l="70%" /><Barre l="30%" /></div>
        </div>
      ))}
    </div>
  )
}
