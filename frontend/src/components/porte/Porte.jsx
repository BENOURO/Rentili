import { traces } from './clous'
import { styleCouleur } from './couleurs'
import './Porte.css'

/** Un battant : le bois peint, ses planches, ses clous. `cote` : 'g' ou 'd'. `coupe` : la porte est moins haute, on garde le haut du dessin. */
export function Battant({ cote, graine, heurtoir, coupe = false }) {
  const t = traces(graine)[cote]
  return (
    <span className={`battant ${cote}`} aria-hidden="true">
      <svg viewBox="0 0 100 330" preserveAspectRatio={coupe ? 'xMidYMin slice' : 'none'}>
        <path className="battant-planches" d="M33.5 0V330M66.5 0V330" />
        <path className="clou" d={t.fins} />
        <path className="clou-reflet" d={t.fins} transform="translate(-.55 -.65)" />
        <path className="clou gros" d={t.gros} />
        <path className="clou-reflet gros" d={t.gros} transform="translate(-1.1 -1.2)" />
      </svg>
      {heurtoir && <span className="heurtoir"><i /></span>}
    </span>
  )
}

/**
 * Une porte de la médina : deux battants cloutés dans un arc de pierre.
 * - `couleur` et `graine` : sa peinture et son dessin de clous (voir couleurs.js et clous.js) ;
 * - `ouverte` : les battants tournent vers l'intérieur et laissent voir `children` ;
 * - `cadre` : 'pierre' (grand arc sculpté), 'simple' (un filet de pierre) ou 'aucun' ;
 * - `heurtoirs` : les deux anneaux.
 */
export default function Porte({ couleur = 'bleu', graine = 0, ouverte = false, cadre = 'simple', heurtoirs = false, className = '', style, children, ...reste }) {
  return (
    <span className={`porte cadre-${cadre}${ouverte ? ' ouverte' : ''} ${className}`} style={{ ...styleCouleur(couleur), ...style }} {...reste}>
      <span className="porte-cadre">
        <span className="porte-baie">
          <span className="porte-dedans">{children}</span>
          <Battant cote="g" graine={graine} heurtoir={heurtoirs} />
          <Battant cote="d" graine={graine} heurtoir={heurtoirs} />
        </span>
      </span>
    </span>
  )
}
