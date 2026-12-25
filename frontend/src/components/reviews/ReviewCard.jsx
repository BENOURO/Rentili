import StarRating from './StarRating'
import SignalerButton from '../../avance/SignalerButton'
import { SentimentBadge } from '../../avance/SentimentResume'
import { useT } from '../../i18n'

/** Une page du livre d'or. */
export default function ReviewCard({ review, canManage, onEdit, onDelete }) {
  const t = useT()
  return (
    <article className="avis">
      <StarRating rating={review.rating} />
      <blockquote className="pre">{review.comment}</blockquote>
      <footer>
        <div>
          <b>{review.item}</b>
          <span className="muted">{t('Loué auprès de {nom}, le {date}', { nom: review.owner, date: review.date })}</span>
        </div>
        <div className="avis-actions">
          <SentimentBadge value={review.sentiment} />
          {review.statut === 'EN_ATTENTE' && <span className="pill warn" title={t('Visible seulement par vous')}>{t('En attente de modération')}</span>}
          {canManage ? (
            <>
              <button className="btn ghost sm" type="button" onClick={() => onEdit(review)}>{t('Modifier')}</button>
              <button className="btn danger sm" type="button" onClick={() => onDelete(review.id)}>{t('Supprimer')}</button>
            </>
          ) : <SignalerButton type="AVIS" id={review.id} />}
        </div>
      </footer>
    </article>
  )
}
