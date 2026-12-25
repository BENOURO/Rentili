import { Link } from 'react-router-dom'
import CoeurFavori from '../../components/CoeurFavori'
import { Battant } from '../../components/porte/Porte'
import '../../components/porte/Porte.css'
import { porteCategorie, styleCouleur } from '../../components/porte/couleurs'
import { useT } from '../../i18n'
import { dt } from './format'

/**
 * Un objet du catalogue, vu depuis la rue : sa photo dans l'embrasure, son prix sur l'étiquette jaune.
 * Libre aujourd'hui, la porte est grande ouverte. Déjà loué, un battant est fermé (il s'ouvre quand on s'approche).
 * `raison` : pourquoi on le recommande (« Pour vous »). `apercu` : carte non cliquable, pour la page « Publier ».
 */
export default function CarteAnnonce({ annonce: a, raison, apercu = false, children }) {
  const t = useT()
  const { couleur, graine } = porteCategorie(a.categorie?.nom)
  const photo = a.photos?.[0]?.image
  const corps = (
    <>
      <span className="seuil-baie">
        {photo ? <img src={photo} alt="" loading="lazy" style={apercu ? undefined : { viewTransitionName: `photo-annonce-${a.id}` }} />
          : <><Battant cote="g" graine={graine} coupe /><Battant cote="d" graine={graine} coupe /></>}
        {photo && a.libre_aujourdhui === false && <Battant cote="d" graine={graine} coupe />}
      </span>
      <span className="prix seuil-prix">{dt(a.prix_jour)} <small>{t('/ jour')}</small></span>
      <span className="seuil-titre">{a.titre}</span>
      <span className="seuil-lieu">{[a.ville, a.proprietaire && t('chez {nom}', { nom: a.proprietaire.display_name })].filter(Boolean).join(', ')}</span>
      {raison ? <span className="seuil-raison">{raison}</span>
        : a.libre_aujourdhui === false ? <span className="seuil-etat">{t("Loué aujourd'hui")}</span>
          : a.libre_aujourdhui && <span className="seuil-etat libre">{t("Libre aujourd'hui")}</span>}
    </>
  )
  if (apercu) return <div className="seuil" style={styleCouleur(couleur)}>{children || corps}</div>
  return (
    <article className="seuil" style={styleCouleur(couleur)}>
      <Link to={`/annonces/${a.id}`}>{corps}</Link>
      <CoeurFavori annonce={a} />
    </article>
  )
}
