import StarRating from './StarRating'
import SignalerButton from '../../avance/SignalerButton'
import { SentimentBadge } from '../../avance/SentimentResume'

export default function ReviewCard({ review, canManage, onEdit, onDelete }) {
  const initials = review.owner.split(' ').map((name) => name[0]).join('').slice(0, 2)

  return (
    <article className="review-card card">
      <div className="review-card-head">
        <div className="avatar md" aria-hidden="true">{initials}</div>
        <div className="grow">
          <h3>{review.item}</h3>
          <p className="small muted">Loué auprès de {review.owner}</p>
        </div>
        <StarRating rating={review.rating} />
      </div>
      <p className="pre review-comment">{review.comment}</p>
      <div className="row" style={{ gap: 6, marginBottom: 8 }}>
        <SentimentBadge value={review.sentiment} />
        {review.statut === 'EN_ATTENTE' && <span className="pill warn" title="Visible seulement par vous">En attente de modération</span>}
      </div>
      <div className="review-card-foot">
        <span className="small muted">{review.date}</span>
        {!canManage && <SignalerButton type="AVIS" id={review.id} />}
        {canManage && (
          <div className="row">
            <button className="btn ghost sm" type="button" onClick={() => onEdit(review)}>Modifier</button>
            <button className="btn danger sm" type="button" onClick={() => onDelete(review.id)}>Supprimer</button>
          </div>
        )}
      </div>
    </article>
  )
}
