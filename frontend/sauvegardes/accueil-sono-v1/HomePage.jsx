import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import ICONS from '../assets/icons'
import MemberCard from './users/MemberCard'
import { GuideBulle, GuideVideo } from '../components/Guide'
import SceneSono from '../components/SceneSono'
import './HomePage.css'

function Icon({ name, lg = false }) {
  // SVG statiques fournis par le projet (Phosphor), jamais de contenu utilisateur
  return <span className={lg ? 'lp-ic lg' : 'lp-ic'} dangerouslySetInnerHTML={{ __html: ICONS[name] }} />
}

const TAGLINE = [
  "Ce qui dort dans votre placard",
  "peut servir à quelqu'un dès demain.",
]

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

/** Apparition au défilement (B7) et phrase clé mot par mot (B11), une seule fois, via IntersectionObserver. */
function useReveal(rootRef, dep, dep2) {
  useEffect(() => {
    const root = rootRef.current
    if (!root) return undefined
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const blocks = root.querySelectorAll('.rv:not(.in)')
    const words = root.querySelectorAll('.lp-tagline .w:not(.on)')
    if (reduce || !('IntersectionObserver' in window)) {
      blocks.forEach((el) => el.classList.add('in'))
      words.forEach((el) => el.classList.add('on'))
      return undefined
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target) } })
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.12 })
    blocks.forEach((el) => io.observe(el))
    const wio = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('on'); wio.unobserve(e.target) } })
    }, { rootMargin: '0px 0px -40% 0px', threshold: 1 })
    words.forEach((el) => wio.observe(el))
    return () => { io.disconnect(); wio.disconnect() }
  }, [rootRef, dep, dep2]) // relancé quand la liste des membres arrive ou que l'aperçu remplace la vidéo
}

export default function HomePage() {
  const { user } = useAuth()
  const [members, setMembers] = useState(null)
  const root = useRef(null)
  const [guideKO, setGuideKO] = useState(false) // vidéo introuvable : on garde l'ancien aperçu
  useEffect(() => { api('/users/').then(setMembers).catch(() => setMembers({ count: 0, results: [] })) }, [])
  useReveal(root, members, guideKO)

  const cta = user
    ? { to: '/annonces', label: 'Parcourir les objets' }
    : { to: '/inscription', label: 'Créer mon compte gratuit' }

  return (
    <div className="lp" ref={root}>
      {/* HERO */}
      <section className={guideKO ? 'lp-hero' : 'lp-hero avec-guide'}>
        {!guideKO && <GuideVideo onEchec={() => setGuideKO(true)} />}
        <div className="lp-wrap lp-hero-grid">
          <div className="lp-hero-copy">
            <span className="lp-eyebrow caption-3"><Icon name="map-pin" /> Location d'objets entre particuliers en Tunisie</span>
            <h1 className="heading-1">Louez l'objet du moment<br />au lieu de l'acheter.</h1>
            <p className="lp-lede body-7 lp-ink2">Perceuse, tente, appareil photo ou sono : RENTILI relie les particuliers qui louent leurs objets à ceux qui en ont besoin, avec le prix par jour et la caution affichés avant toute demande.</p>
            <GuideBulle />
            <Link className="lp-btn button-lg" to={cta.to}>{cta.label} <Icon name="arrow-right" /></Link>
            <ul className="lp-proof body-5">
              <li><Icon name="check" /> Inscription gratuite</li>
              <li><Icon name="check" /> Aucun paiement à la demande</li>
              {members && members.count > 0 && <li><Icon name="check" /> {members.count} membres inscrits</li>}
            </ul>
          </div>

          {guideKO ? (
            <div className="lp-mock rv" role="img" aria-label="Aperçu d'une demande de réservation dans RENTILI">
              <div className="lp-mock-card">
                <div className="lp-mock-top">
                  <div style={{ display: 'grid', gap: 'var(--s-75)' }}>
                    <span className="lp-tag caption-4"><Icon name="tent" /> Camping</span>
                    <span className="heading-6">Tente familiale 4 places</span>
                    <span className="body-6 lp-muted">Tunis · proposée par Karim B.</span>
                  </div>
                  <span className="lp-thumb"><Icon name="tent" lg /></span>
                </div>
                <div className="lp-dates">
                  <div className="lp-field"><span className="caption-5 lp-muted">Du</span><span className="body-5">jeu. 3 déc.</span></div>
                  <div className="lp-field"><span className="caption-5 lp-muted">Au</span><span className="body-5">sam. 5 déc.</span></div>
                </div>
                <div className="lp-recap body-6">
                  <div><span>25 DT × 3 jours</span><span>75 DT</span></div>
                  <div className="lp-muted"><span>Caution, rendue au retour</span><span>150 DT</span></div>
                  <div className="lp-total body-4"><span>Total de la location</span><span>75 DT</span></div>
                </div>
                <div className="lp-mock-btn button-md">Envoyer la demande</div>
              </div>
              <div className="lp-toast">
                <span className="lp-dot"><Icon name="check" /></span>
                <span><span className="body-4" style={{ display: 'block' }}>Demande acceptée</span><span className="caption-5" style={{ opacity: 0.75 }}>Karim a confirmé vos dates</span></span>
              </div>
            </div>
          ) : null}
        </div>
      </section>

      {/* SCÈNE 3D AU DÉFILEMENT */}
      <SceneSono />

      {/* CONSTAT */}
      <section className="lp-section" aria-labelledby="lp-pb">
        <div className="lp-wrap">
          <div className="lp-head rv">
            <span className="lp-eyebrow caption-3">Le constat</span>
            <h2 className="heading-2" id="lp-pb">Acheter pour un seul usage,<br />c'est payer trop cher.</h2>
            <p className="body-3 lp-ink2">Chez beaucoup d'entre nous, une tente, une perceuse ou une sono dort dans un placard. Pendant ce temps, quelqu'un à deux rues en cherche une pour samedi. RENTILI fait se rencontrer ces deux personnes.</p>
          </div>
          <div className="lp-compare">
            <div className="lp-panel lp-before rv">
              <h3 className="heading-6">Sans RENTILI</h3>
              <ul className="body-3">
                <li><Icon name="x" /> Vous achetez un objet neuf pour un seul usage</li>
                <li><Icon name="x" /> Vous demandez autour de vous sans savoir qui en a un</li>
                <li><Icon name="x" /> Le prix et la caution se discutent au cas par cas</li>
                <li><Icon name="x" /> Vos objets à vous ne rapportent rien</li>
              </ul>
            </div>
            <div className="lp-panel lp-after rv">
              <h3 className="heading-6">Avec RENTILI</h3>
              <ul className="body-3">
                <li><Icon name="check" /> Vous payez seulement les jours où vous l'utilisez</li>
                <li><Icon name="check" /> Vous trouvez l'objet par catégorie, ville et dates libres</li>
                <li><Icon name="check" /> Prix par jour et caution sont écrits sur l'annonce</li>
                <li><Icon name="check" /> Ce qui dort chez vous vous rapporte un revenu</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* AVANTAGES */}
      <section className="lp-section lp-tight" aria-labelledby="lp-av">
        <div className="lp-wrap">
          <div className="lp-head rv">
            <span className="lp-eyebrow caption-3">Avantages</span>
            <h2 className="heading-2" id="lp-av">Une location claire,<br />du premier message au retour.</h2>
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
                <h3 className="heading-6">{title}</h3>
                <p className="body-3 lp-ink2">{text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* B11 PHRASE CLÉ */}
      <section className="lp-reveal" aria-label="Notre idée">
        <div className="lp-wrap">
          <p className="lp-tagline heading-2">
            {TAGLINE.map((line, i) => (
              <span key={line}>
                {line.split(' ').map((w, j) => <span className="w" key={j}>{w}{' '}</span>)}
                {i < TAGLINE.length - 1 && <br />}
              </span>
            ))}
          </p>
        </div>
      </section>

      {/* COMMENT ÇA MARCHE */}
      <section className="lp-section" aria-labelledby="lp-et">
        <div className="lp-wrap">
          <div className="lp-head rv">
            <span className="lp-eyebrow caption-3">Comment ça marche</span>
            <h2 className="heading-2" id="lp-et">Trois étapes,<br />sans paiement à l'avance.</h2>
          </div>
          <ol className="lp-steps">
            {[
              ['Créez votre compte', 'Un email, un mot de passe, votre nom. C\'est gratuit et le même compte sert pour louer et pour proposer.'],
              ['Choisissez et demandez', "Trouvez l'objet, sélectionnez vos dates et envoyez la demande avec un message. Rien n'est payé à ce moment."],
              ['Utilisez, rendez, notez', "Le propriétaire accepte, vous vous organisez par message. Une fois l'objet rendu, vous laissez un avis."],
            ].map(([title, text], i) => (
              <li className="lp-step rv" key={title}>
                <span className="lp-step-num body-4">{i + 1}</span>
                <h3 className="heading-6">{title}</h3>
                <p className="body-3 lp-ink2">{text}</p>
              </li>
            ))}
          </ol>
          <div className="lp-owner rv">
            <Icon name="package" lg />
            <p className="body-3"><span className="body-1">Vous avez des objets qui dorment ?</span> Publiez une annonce avec un titre, un prix par jour, une caution et des photos. Vous recevez les demandes et décidez pour chacune.</p>
            <Link className="lp-link body-4" to={user ? '/annonces/publier' : '/inscription'} style={{ whiteSpace: 'nowrap' }}>Publier une annonce <Icon name="arrow-right" /></Link>
          </div>
        </div>
      </section>

      {/* PREUVE : les vrais membres */}
      {members && members.results.length > 0 && (
        <section className="lp-section lp-tight" aria-labelledby="lp-mb">
          <div className="lp-wrap">
            <div className="lp-head lp-members-head rv" style={{ maxWidth: 'none' }}>
              <div style={{ display: 'grid', gap: 'var(--s-200)' }}>
                <span className="lp-eyebrow caption-3">La communauté</span>
                <h2 className="heading-2" id="lp-mb">Ils ont déjà rejoint RENTILI.</h2>
              </div>
              <Link className="lp-link body-4" to="/membres">Voir tous les membres <Icon name="arrow-right" /></Link>
            </div>
            <div className="member-grid rv">{members.results.slice(0, 6).map((m) => <MemberCard key={m.id} member={m} />)}</div>
          </div>
        </section>
      )}

      {/* FAQ */}
      <section className="lp-section lp-tight" aria-labelledby="lp-fq">
        <div className="lp-wrap lp-faq-grid">
          <div className="lp-head rv" style={{ marginBottom: 0 }}>
            <span className="lp-eyebrow caption-3">Questions</span>
            <h2 className="heading-2" id="lp-fq">Avant de vous lancer.</h2>
            <p className="body-3 lp-ink2">Les réponses aux questions qu'on nous pose le plus.</p>
          </div>
          <div className="lp-faq rv">
            {FAQ.map(([q, a]) => (
              <details key={q}><summary className="title-3">{q}<Icon name="plus" /></summary><p className="body-3">{a}</p></details>
            ))}
          </div>
        </div>
      </section>

      {/* GARANTIES + APPEL FINAL */}
      <section className="lp-section lp-tight" aria-labelledby="lp-cta">
        <div className="lp-wrap">
          <ul className="lp-guarantees">
            {[
              ['wallet', 'Inscription gratuite', 'Aucun abonnement, aucun frais pour créer votre compte.'],
              ['hand-coins', "Demander n'engage à rien", "Aucun paiement tant que le propriétaire n'a pas accepté."],
              ['arrows-clockwise', 'Annulable avant le premier jour', "Tant que la location n'a pas commencé, vous pouvez annuler."],
            ].map(([icon, title, text]) => (
              <li className="lp-guarantee rv" key={icon}>
                <Icon name={icon} lg />
                <span><span className="body-1" style={{ display: 'block' }}>{title}</span><span className="body-6 lp-muted">{text}</span></span>
              </li>
            ))}
          </ul>
          <div className="lp-final rv">
            <h2 className="heading-2" id="lp-cta">L'objet qu'il vous faut<br />est sûrement à deux rues.</h2>
            <p className="body-3 lp-ink2">Créez votre compte en une minute, parcourez les objets près de chez vous et envoyez votre première demande.</p>
            <Link className="lp-btn button-lg" to={cta.to}>{cta.label} <Icon name="arrow-right" /></Link>
          </div>
        </div>
      </section>
    </div>
  )
}
