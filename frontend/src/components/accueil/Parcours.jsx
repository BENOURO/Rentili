import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useT } from '../../i18n'
import useCompteur from '../useCompteur'
import { objetDetoure } from '../porte/couleurs'

const ETAPES = [
  ['Vous demandez', 'Choisissez vos dates : le total s’affiche, la caution à part. Demander n’engage à rien.'],
  ['Le voisin répond', 'Il accepte, ou il refuse avec un motif. Rien n’est payé avant son accord.'],
  ['Vous l’utilisez', 'Une photo au départ, une au retour : l’état de l’objet est clair pour tout le monde.'],
  ['Vous le rendez', 'La caution vous revient, et chacun laisse un avis à l’autre.'],
]

/** La clé avance le long des clous pendant qu'on défile, et passe par les quatre étapes d'une location. */
export function Etapes() {
  const t = useT()
  const boite = useRef(null)
  const [passees, setPassees] = useState(0)
  useEffect(() => {
    const el = boite.current
    let raf = 0
    const avancer = () => {
      raf = 0
      const r = el.getBoundingClientRect(), h = window.innerHeight
      const k = Math.min(1, Math.max(0, (h * 0.82 - r.top) / (h * 0.5 + r.height * 0.35)))
      el.style.setProperty('--k', k.toFixed(4))
      setPassees(Math.min(ETAPES.length, Math.floor(k * (ETAPES.length - 1) + 1.02)))
    }
    const demander = () => { if (!raf) raf = requestAnimationFrame(avancer) }
    avancer()
    window.addEventListener('scroll', demander, { passive: true })
    window.addEventListener('resize', demander)
    return () => { cancelAnimationFrame(raf); window.removeEventListener('scroll', demander); window.removeEventListener('resize', demander) }
  }, [])
  return (
    <section className="etapes-loc" aria-labelledby="et-titre">
      <div className="wrap">
        <h2 id="et-titre">{t('Une clé, quatre étapes.')}</h2>
        <ol ref={boite}>
          <span className="fil" aria-hidden="true"><i /><svg viewBox="0 0 64 40"><g><circle cx="16" cy="20" r="10.5" /><path d="M26.5 20H57M46 20v9M55 20v7" /></g></svg></span>
          {ETAPES.map(([titre, texte], i) => (
            <li key={titre} className={i < passees ? 'passee' : undefined}>
              <span className="noeud" aria-hidden="true" />
              <h3>{t(titre)}</h3>
              <p>{t(texte)}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

/** « Payez les jours, pas l'objet » : un vrai objet du catalogue, un nombre de jours, et le total sur l'étiquette. */
export function Calcul({ annonces }) {
  const t = useT()
  const liste = (annonces || []).filter((a) => a.photos?.length).slice(0, 6)
  const [choix, setChoix] = useState(null)
  const [jours, setJours] = useState(3)
  const a = liste.find((x) => x.id === choix) || liste.find((x) => Number(x.prix_jour) === 25) || liste[0]
  const total = a ? Number(a.prix_jour) * jours : 0
  const affiche = useCompteur(total, 420)
  if (!a) return null
  return (
    <section className="calcul" aria-labelledby="calc-titre">
      <div className="wrap">
        <div className="calcul-reglage">
          <h2 id="calc-titre">{t("Payez les jours, pas l'objet.")}</h2>
          <div className="calcul-objets" role="radiogroup" aria-label={t("Choisir un objet pour l'exemple")}>
            {liste.map((x) => (
              <button key={x.id} type="button" role="radio" aria-checked={x.id === a.id} onClick={() => setChoix(x.id)} title={x.titre}>
                <img src={objetDetoure(x.photos[0].image) || x.photos[0].image} className={objetDetoure(x.photos[0].image) ? 'detoure' : undefined} alt={x.titre} loading="lazy" />
              </button>
            ))}
          </div>
          <label htmlFor="calc-jours">{a.titre}, <b>{jours > 1 ? t('{n} jours', { n: jours }) : t('1 jour')}</b></label>
          <input id="calc-jours" type="range" min="1" max="14" value={jours} onChange={(e) => setJours(Number(e.target.value))}
            style={{ '--pct': `${((jours - 1) / 13) * 100}%` }} aria-valuetext={t('{n} jours', { n: jours })} />
          <p className="muted">{t('{p} DT par jour. La caution de {c} DT est affichée à part et rendue au retour.', { p: Number(a.prix_jour), c: Number(a.caution) })}</p>
        </div>
        <Link to={`/annonces/${a.id}`} className="calcul-carton" key={a.id} aria-label={`${a.titre}, ${total} DT`}>
          <b>{Math.round(affiche)}<small>DT</small></b>
          <span>{jours > 1 ? t('pour {n} jours', { n: jours }) : t('pour 1 jour')}</span>
        </Link>
      </div>
    </section>
  )
}

const ARABE = {
  tunis: 'تونس', ariana: 'أريانة', 'ben arous': 'بن عروس', manouba: 'منوبة', nabeul: 'نابل', zaghouan: 'زغوان', bizerte: 'بنزرت', beja: 'باجة',
  jendouba: 'جندوبة', 'le kef': 'الكاف', kef: 'الكاف', siliana: 'سليانة', sousse: 'سوسة', monastir: 'المنستير', mahdia: 'المهدية', sfax: 'صفاقس',
  kairouan: 'القيروان', kasserine: 'القصرين', 'sidi bouzid': 'سيدي بوزيد', gabes: 'قابس', medenine: 'مدنين', tataouine: 'تطاوين', gafsa: 'قفصة',
  tozeur: 'توزر', kebili: 'قبلي', hammamet: 'الحمامات', djerba: 'جربة', 'la marsa': 'المرسى', carthage: 'قرطاج', 'sidi bou said': 'سيدي بوسعيد',
}
const cle = (v) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

/** Les villes où il y a des objets, sur des plaques de rue émaillées, en arabe et en français comme les vraies. */
export function Villes({ parVille }) {
  const t = useT()
  if (!parVille?.length) return null
  return (
    <section className="villes" aria-labelledby="v-titre">
      <div className="wrap">
        <h2 id="v-titre">{t("Commencez par votre ville.")}</h2>
        <ul>
          {parVille.map((v) => (
            <li key={v.ville}>
              <Link to={`/annonces?ville=${encodeURIComponent(v.ville)}`} className="plaque">
                {ARABE[cle(v.ville)] && <span lang="ar" dir="rtl">{ARABE[cle(v.ville)]}</span>}
                <b>{v.ville}</b>
                <small>{v.n > 1 ? t('{n} objets', { n: v.n }) : t('1 objet')}</small>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
