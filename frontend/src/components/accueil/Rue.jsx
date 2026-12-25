import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api/client'
import { useT } from '../../i18n'
import Porte from '../porte/Porte'
import { objetDetoure, porteCategorie, styleCouleur } from '../porte/couleurs'

/*
  La rue : une maison par catégorie du catalogue. La porte s'ouvre quand on approche (souris, clavier, ou défilement
  sur téléphone) et montre ce qui se loue derrière. Quand la rue apparaît, les portes s'ouvrent une fois, l'une après l'autre.
*/
const HAUTEURS = [0.86, 1, 0.92, 1.06, 0.88, 0.98]

function Maison({ categorie, i, ouverte, surApproche, premier }) {
  const t = useT()
  const { couleur, graine, objet } = porteCategorie(categorie.nom)
  const photo = premier?.photos?.[0]?.image
  const image = objetDetoure(photo) || (objet && !photo ? `/objets/${objet}.webp` : null)
  return (
    <li className={`maison m-${i % 6}`} style={{ '--haut': HAUTEURS[i % 6], ...styleCouleur(couleur) }}>
      <Link to={`/annonces?categorie=${categorie.id}`} data-rang={i}
        onMouseEnter={() => surApproche(i)} onMouseLeave={() => surApproche(-1)} onFocus={() => surApproche(i)} onBlur={() => surApproche(-1)}>
        <span className="maison-fenetre" aria-hidden="true" />
        <span className="maison-nom">{t(categorie.nom)}</span>
        <Porte couleur={couleur} graine={graine} ouverte={ouverte} heurtoirs>
          {image ? <img className={`detoure d-${image.split('/').pop().split('.')[0]}`} src={image} alt="" loading="lazy" /> : photo && <img className="pleine" src={photo} alt="" loading="lazy" />}
        </Porte>
        <span className="maison-prix">{categorie.n === 0 ? t('Bientôt') : categorie.min != null ? t('dès {p} DT / jour', { p: categorie.min }) : t('Voir')}</span>
      </Link>
    </li>
  )
}

export default function Rue() {
  const t = useT()
  const [categories, setCategories] = useState(null)
  const [ouverte, setOuverte] = useState(-1)
  const [vague, setVague] = useState(-1)
  const rue = useRef(null)

  // les catégories, puis pour chacune le nombre d'objets, le prix le plus bas et une photo
  useEffect(() => {
    let fini = false
    api('/reservations/annonces/categories/').then(async (liste) => {
      const detail = await Promise.all(liste.map((c) => api(`/reservations/annonces/?categorie=${c.id}`).then((d) => ({
        ...c, n: d.count, premier: d.results[0], min: d.results.length ? Math.min(...d.results.map((a) => Number(a.prix_jour))) : null,
      })).catch(() => ({ ...c, n: null }))))
      if (!fini) setCategories(detail)
    }).catch(() => { if (!fini) setCategories([]) })
    return () => { fini = true }
  }, [])

  // une fois, quand la rue apparaît : les portes s'ouvrent l'une après l'autre
  useEffect(() => {
    if (!categories?.length || !rue.current) return undefined
    const reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const tactile = !window.matchMedia('(hover: hover)').matches
    const minuteurs = []
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      io.disconnect()
      if (reduit || tactile) return
      categories.forEach((_, i) => minuteurs.push(window.setTimeout(() => setVague(i), 250 + i * 210)))
      minuteurs.push(window.setTimeout(() => setVague(-1), 250 + categories.length * 210 + 260))
    }, { threshold: 0.45 })
    io.observe(rue.current)
    // téléphone : la porte devant laquelle on s'arrête s'ouvre
    let passage
    if (tactile) {
      passage = new IntersectionObserver((entrees) => entrees.forEach((e) => {
        if (e.isIntersecting) setOuverte(Number(e.target.dataset.rang))
      }), { root: rue.current, rootMargin: '0px -38% 0px -38%', threshold: 0 })
      rue.current.querySelectorAll('a[data-rang]').forEach((a) => passage.observe(a))
    }
    return () => { io.disconnect(); passage?.disconnect(); minuteurs.forEach(window.clearTimeout) }
  }, [categories])

  if (categories && !categories.length) return null
  return (
    <section className="rue" aria-labelledby="rue-titre">
      <div className="wrap rue-tete">
        <h2 id="rue-titre">{t('Derrière chaque porte, un objet qui attend.')}</h2>
        <p>{t("Il sert deux fois par an chez l'un, il vous manque ce week-end. Choisissez une porte.")}</p>
      </div>
      <ul className="rue-maisons" ref={rue} style={{ '--n': categories?.length || 6 }}>
        {(categories || Array.from({ length: 6 }, (_, i) => ({ id: `v${i}`, nom: '', vide: true }))).map((c, i) => (c.vide
          ? <li key={c.id} className={`maison m-${i} vide`} style={{ '--haut': HAUTEURS[i] }} aria-hidden="true" />
          : <Maison key={c.id} categorie={c} i={i} premier={c.premier} ouverte={ouverte === i || (vague >= 0 && (vague === i || vague === i + 1))} surApproche={setOuverte} />))}
      </ul>
      <div className="rue-sol" aria-hidden="true" />
    </section>
  )
}
