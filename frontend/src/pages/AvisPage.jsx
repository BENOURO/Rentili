import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import ReviewCard from '../components/reviews/ReviewCard'
import ReviewForm from '../components/reviews/ReviewForm'
import ReviewHero from '../components/reviews/ReviewHero'
import ReviewToolbar from '../components/reviews/ReviewToolbar'
import { useAuth } from '../auth/AuthContext'
import { useT } from '../i18n'
import './AvisPage.css'
import {
  createAvis,
  deleteAvis,
  getAvis,
  getEligibleAvis,
  updateAvis,
} from '../services/avisService'

const emptyForm = {
  utilisateur_id: 1,
  annonce_id: '',
  reservation_id: '',
  rating: 5,
  comment: '',
}

export default function AvisPage() {
  const { user } = useAuth()
  const t = useT()
  const [searchParams, setSearchParams] = useSearchParams()
  const [reviews, setReviews] = useState([])
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [editingId, setEditingId] = useState(null)
  const [error, setError] = useState('')
  const [eligibleState, setEligibleReservations] = useState([])
  const eligibleReservations = user ? eligibleState : []
  const [form, setForm] = useState({
    ...emptyForm,
    utilisateur_id: user?.id ?? emptyForm.utilisateur_id,
  })

  const listerAvis = useCallback(async () => {
    try {
      setReviews(await getAvis())
    } catch (loadError) {
      setError(loadError.message)
    }
  }, [])

  useEffect(() => {
    Promise.resolve().then(listerAvis)
  }, [listerAvis])

  useEffect(() => {
    if (!user) return
    getEligibleAvis()
      .then((eligible) => {
        setEligibleReservations(eligible)
        const reservationId = Number(searchParams.get('reservation'))
        const annonceId = Number(searchParams.get('annonce'))
        if (reservationId && eligible.some((item) => item.reservation_id === reservationId)) {
          setForm((current) => ({
            ...current,
            reservation_id: String(reservationId),
            annonce_id: annonceId || current.annonce_id,
            utilisateur_id: user.id,
          }))
          window.requestAnimationFrame(() => {
            document.querySelector('#ajouter')?.scrollIntoView({ behavior: 'smooth' })
          })
        }
      })
      .catch(() => setEligibleReservations([]))
  }, [user, searchParams])

  const objectReviews = useMemo(() => {
    const selectedAnnonceId = Number(searchParams.get('annonce'))
    return selectedAnnonceId
      ? reviews.filter((review) => review.annonce_id === selectedAnnonceId)
      : reviews
  }, [reviews, searchParams])

  const visibleReviews = useMemo(() => objectReviews.filter((review) => {
    const matchesSearch = `${review.item} ${review.owner} ${review.comment}`
      .toLowerCase()
      .includes(search.toLowerCase())
    const matchesFilter =
      filter === 'all' ||
      (filter === 'positive' && review.rating >= 4) ||
      (filter === 'low' && review.rating <= 3)
    return matchesSearch && matchesFilter
  }), [objectReviews, search, filter])

  const average = objectReviews.length
    ? (objectReviews.reduce((total, review) => total + review.rating, 0) / objectReviews.length).toFixed(1)
    : '0.0'

  function resetForm() {
    setEditingId(null)
    setForm({
      ...emptyForm,
      utilisateur_id: user?.id ?? emptyForm.utilisateur_id,
    })
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (!form.comment.trim()) return

    setError('')
    const payload = {
      utilisateur_id: Number(form.utilisateur_id),
      annonce_id: Number(form.annonce_id),
      reservation_id: Number(form.reservation_id),
      note: Number(form.rating),
      commentaire: form.comment.trim(),
    }

    try {
      if (editingId) await updateAvis(editingId, payload)
      else await createAvis(payload)
      await listerAvis()
      resetForm()
    } catch (submitError) {
      setError(submitError.message)
    }
  }

  function editReview(review) {
    setEditingId(review.id)
    setForm({
      utilisateur_id: review.utilisateur_id,
      annonce_id: review.annonce_id,
      reservation_id: review.reservation_id,
      rating: review.rating,
      comment: review.comment,
    })
    window.requestAnimationFrame(() => {
      document.querySelector('#ajouter')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      window.setTimeout(() => document.querySelector('#comment')?.focus(), 350)
    })
  }

  async function deleteReview(id) {
    setError('')
    try {
      await deleteAvis(id)
      await listerAvis()
      if (editingId === id) resetForm()
    } catch (deleteError) {
      setError(deleteError.message)
    }
  }

  const annonceChoisie = Number(searchParams.get('annonce'))
  const nomAnnonce = visibleReviews[0]?.item ?? reviews.find((review) => review.annonce_id === annonceChoisie)?.item ?? t('Objet {n}', { n: annonceChoisie })

  return (
    <>
      <ReviewHero
        reviewCount={objectReviews.length}
        average={average}
        positiveCount={objectReviews.filter((review) => review.rating >= 4).length}
      >
        {(editingId || eligibleReservations.length > 0) && (
          <button className="btn" type="button" onClick={() => {
            if (!editingId && !form.reservation_id) {
              const [premiere] = eligibleReservations
              setForm((f) => ({ ...f, reservation_id: String(premiere.reservation_id), annonce_id: premiere.annonce_id }))
            }
            window.requestAnimationFrame(() => document.querySelector('#ajouter')?.scrollIntoView({ behavior: 'smooth' }))
          }}>{t('Laisser un avis')}</button>
        )}
      </ReviewHero>

      <section className="wrap page" id="avis">
        <ReviewToolbar search={search} filter={filter} onSearchChange={setSearch} onFilterChange={setFilter} />

        {annonceChoisie > 0 && (
          <div className="row livre-objet">
            <h2>{t('Avis pour « {titre} »', { titre: nomAnnonce })}</h2>
            <button className="btn ghost sm" type="button" onClick={() => setSearchParams({})}>{t('Voir tous les objets')}</button>
          </div>
        )}

        {error && <div className="alert" role="alert">{error}</div>}

        {visibleReviews.length ? (
          <div className="livre">
            {visibleReviews.map((review) => (
              <ReviewCard key={review.id} review={review} canManage={Boolean(user && review.utilisateur_id === user.id)} onEdit={editReview} onDelete={deleteReview} />
            ))}
          </div>
        ) : (
          <div className="empty">
            <h3>{t('Aucun avis trouvé')}</h3>
            <p>{t('Essayez un autre mot, ou revenez après votre prochaine location.')}</p>
          </div>
        )}
      </section>

      <ReviewForm
        editingId={editingId}
        form={form}
        eligibleReservations={eligibleReservations}
        onChange={setForm}
        onSubmit={handleSubmit}
        onReset={resetForm}
      />
    </>
  )
}
