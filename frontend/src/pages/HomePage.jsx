import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import ICONS from '../assets/icons'
import MemberCard from './users/MemberCard'
import AccueilScene from '../components/AccueilScene'
import { useT } from '../i18n'
import './HomePage.css'

function Icon({ name, lg = false }) {
  // SVG statiques fournis par le projet (Phosphor), jamais de contenu utilisateur
  return <span className={lg ? 'lp-ic lg' : 'lp-ic'} dangerouslySetInnerHTML={{ __html: ICONS[name] }} />
}

const FAQ = [
  ["Combien coûte l'inscription ?", "Rien. L'inscription est gratuite, et le même compte sert pour louer et pour proposer vos objets."],
  ["Comment est calculé le prix d'une location ?", "Prix par jour multiplié par le nombre de jours, jour de début et jour de fin compris. Une tente à 25 DT par jour du jeudi au samedi fait 3 jours, soit 75 DT."],
  ["À quoi sert la caution ?", "Le propriétaire fixe un montant de caution, affiché à part sur l'annonce. Elle est rendue au retour de l'objet et ne fait pas partie du prix de la location."],
  ["Paiement au moment de la demande ?", "Non. Une demande ne vous engage à aucun paiement : le propriétaire doit d'abord l'accepter."],
  ["Et si le propriétaire refuse ?", "La demande passe au statut « Refusée », en général avec un motif. Vous pouvez choisir d'autres dates ou un autre objet."],
  ["Annuler une réservation, c'est possible ?", "Oui. Une demande en attente s'annule à tout moment. Une réservation acceptée peut être annulée par le locataire ou le propriétaire tant que la location n'a pas commencé."],
  ["Qui voit mon email et mon téléphone ?", "Personne d'autre que vous. Votre profil public affiche seulement votre nom, votre ville, votre ancienneté et les avis reçus."],
  ["Comment supprimer mon compte ?", "Depuis votre profil, en un clic. Vos données personnelles sont effacées et vos réservations à venir sont annulées."],
]

/** Apparition au défilement (B7), une seule fois, via IntersectionObserver. */
function useReveal(rootRef, dep) {
  useEffect(() => {
    const root = rootRef.current
    if (!root) return undefined
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const blocks = root.querySelectorAll('.rv:not(.in)')
    if (reduce || !('IntersectionObserver' in window)) {
      blocks.forEach((el) => el.classList.add('in'))
      return undefined
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target) } })
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.12 })
    blocks.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [rootRef, dep]) // relancé quand la liste des membres arrive
}

export default function HomePage() {
  const { user } = useAuth()
  const [members, setMembers] = useState(null)
  const root = useRef(null)
  const t = useT()
  useEffect(() => {
    // la liste des membres est réservée aux utilisateurs connectés
    if (!user) return
    api('/users/').then(setMembers).catch(() => setMembers({ count: 0, results: [] }))
  }, [user])
  useReveal(root, members)

  const cta = user
    ? { to: '/annonces', label: t('Parcourir les objets') }
    : { to: '/inscription', label: t('Créer mon compte gratuit') }

  return (
    <div className="lp" ref={root}>
      {/* ACCUEIL EN MOUVEMENT : logo 3D, chapitres colorés */}
      <AccueilScene cta={cta} publier={user ? '/annonces/publier' : '/inscription'} />

      {/* AVANTAGES */}
      <section className="lp-section lp-tight" aria-labelledby="lp-av">
        <div className="lp-wrap">
          <div className="lp-head rv">
            <span className="lp-eyebrow caption-3">{t('Avantages')}</span>
            <h2 className="heading-2 lp-gros" id="lp-av">{t('Une location claire,')}<br />{t('du premier message au retour.')}</h2>
          </div>
          <div className="lp-benefits">
            {[
              ['hand-coins', 'Le prix exact avant de demander', 'Prix par jour multiplié par le nombre de jours, caution affichée à part. Le total se calcule pendant que vous choisissez vos dates.'],
              ['calendar-check', 'Jamais deux locations aux mêmes dates', "Un objet déjà réservé sur une période ne peut pas l'être une seconde fois. Les périodes prises sont visibles sur l'annonce."],
              ['shield-check', 'Vous savez à qui vous louez', 'Chaque membre a un profil public avec sa ville, son ancienneté et les avis laissés après chaque location terminée.'],
              ['chat-circle-text', 'Tout se règle par message', 'Posez vos questions au propriétaire avant de réserver. Votre email et votre téléphone restent privés.'],
              ['handshake', 'Chacun garde la main', "Le propriétaire accepte ou refuse chaque demande, avec un motif. Locataire et propriétaire peuvent annuler tant que la location n'a pas commencé."],
            ].map(([icon, title, text]) => (
              <article className="lp-benefit rv" key={icon}>
                <span className="lp-benefit-icon"><Icon name={icon} lg /></span>
                <h3 className="heading-6">{t(title)}</h3>
                <p className="body-3 lp-ink2">{t(text)}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* PREUVE : les vrais membres */}
      {user && members && members.results.length > 0 && (
        <section className="lp-section lp-tight" aria-labelledby="lp-mb">
          <div className="lp-wrap">
            <div className="lp-head lp-members-head rv" style={{ maxWidth: 'none' }}>
              <div style={{ display: 'grid', gap: 'var(--s-200)' }}>
                <span className="lp-eyebrow caption-3">{t('La communauté')}</span>
                <h2 className="heading-2 lp-gros" id="lp-mb">{t('Ils ont déjà rejoint RENTILI.')}</h2>
              </div>
              <Link className="lp-link body-4" to="/membres">{t('Voir tous les membres')} <Icon name="arrow-right" /></Link>
            </div>
            <div className="member-grid rv">{members.results.slice(0, 6).map((m) => <MemberCard key={m.id} member={m} />)}</div>
          </div>
        </section>
      )}

      {/* FAQ */}
      <section className="lp-section lp-tight" aria-labelledby="lp-fq">
        <div className="lp-wrap lp-faq-grid">
          <div className="lp-head rv" style={{ marginBottom: 0 }}>
            <span className="lp-eyebrow caption-3">{t('Questions')}</span>
            <h2 className="heading-2 lp-gros" id="lp-fq">{t('Avant de vous lancer.')}</h2>
            <p className="body-3 lp-ink2">{t('Les réponses aux questions qu\'on nous pose le plus.')}</p>
          </div>
          <div className="lp-faq rv">
            {FAQ.map(([q, a]) => (
              <details key={q}><summary className="title-3">{t(q)}<Icon name="plus" /></summary><p className="body-3">{t(a)}</p></details>
            ))}
          </div>
        </div>
      </section>

      {/* APPEL FINAL, plein écran */}
      <section className="lp-fin" aria-labelledby="lp-cta">
        <div className="lp-wrap">
          <h2 className="lp-fin-titre" id="lp-cta">
            <span className="calque plein"><span>{t('L\'objet qu\'il vous faut')}</span><span>{t('est à deux rues.')}</span></span>
            <span className="calque contour" aria-hidden="true"><span>{t('L\'objet qu\'il vous faut')}</span><span>{t('est à deux rues.')}</span></span>
          </h2>
          <div className="lp-fin-bas">
            <ul className="lp-fin-garanties">
              {[
                ['wallet', 'Inscription gratuite'],
                ['hand-coins', "Demander n'engage à rien"],
                ['arrows-clockwise', 'Annulable avant le premier jour'],
              ].map(([icon, title]) => (
                <li key={icon}><Icon name={icon} /> {t(title)}</li>
              ))}
            </ul>
            <Link className="lp-fin-btn" to={cta.to}>{cta.label} <Icon name="arrow-right" /></Link>
          </div>
        </div>
      </section>
    </div>
  )
}
