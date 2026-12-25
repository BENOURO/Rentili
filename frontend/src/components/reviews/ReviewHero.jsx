import { useT } from '../../i18n'
import useCompteur from '../useCompteur'
import StarRating from './StarRating'

/** L'ouverture du livre d'or : la note moyenne, et combien de voisins ont écrit. */
export default function ReviewHero({ reviewCount, average, positiveCount, children }) {
  const t = useT()
  const note = useCompteur(Number(average), 900)
  return (
    <section className="livre-tete">
      <div className="wrap">
        <div>
          <h1>{t("Le livre d'or du quartier.")}</h1>
          <p>{t("Après chaque location, l'un et l'autre laissent un mot. Lisez-les avant de prêter ou de louer.")}</p>
          {children}
        </div>
        <div className="livre-note">
          <b>{note.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</b>
          <StarRating rating={Number(average)} />
          <span>{reviewCount > 1 ? t('{n} avis, dont {p} positifs', { n: reviewCount, p: positiveCount }) : t('{n} avis', { n: reviewCount })}</span>
        </div>
      </div>
    </section>
  )
}
