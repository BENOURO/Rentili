import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import MemberCard from './users/MemberCard'
import Entree from '../components/accueil/Entree'
import Rue from '../components/accueil/Rue'
import { Calcul, Etapes, Villes } from '../components/accueil/Parcours'
import Paillasson from '../components/accueil/Paillasson'
import { objetDetoure } from '../components/porte/couleurs'
import { useT } from '../i18n'
import './HomePage.css'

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

export default function HomePage() {
  const { user } = useAuth()
  const [apercu, setApercu] = useState(null)
  const [annonces, setAnnonces] = useState(null)
  const [members, setMembers] = useState(null)
  const t = useT()
  useEffect(() => {
    api('/reservations/annonces/apercu/').then(setApercu).catch(() => setApercu({}))
    api('/reservations/annonces/').then((d) => setAnnonces(d.results)).catch(() => setAnnonces([]))
  }, [])
  useEffect(() => {
    if (!user) return // la liste des membres est réservée aux utilisateurs connectés
    api('/users/').then(setMembers).catch(() => setMembers({ count: 0, results: [] }))
  }, [user])

  const cta = user ? { to: '/annonces', label: t('Parcourir les objets') } : { to: '/inscription', label: t('Créer mon compte gratuit') }

  return (
    <div className="accueil">
      <Entree apercu={apercu} />
      <Rue />
      <Etapes />
      <Calcul annonces={annonces} />

      <section className="proposer" aria-labelledby="pr-titre">
        <div className="wrap">
          <div>
            <h2 id="pr-titre">{t('Votre placard peut rapporter.')}</h2>
            <p>{t('Une photo, un prix par jour, une caution. Vous acceptez ou refusez chaque demande, et votre téléphone reste privé.')}</p>
            <Link className="btn jaune" to={user ? '/annonces/publier' : '/inscription'}>{t('Publier une annonce')}</Link>
          </div>
          <div className="proposer-objets">
            {(annonces || []).filter((a) => objetDetoure(a.photos?.[0]?.image)).slice(0, 4).map((a) => (
              <Link key={a.id} to={`/annonces/${a.id}`} aria-label={`${a.titre}, ${Number(a.prix_jour)} DT ${t('/ jour')}`}>
                <img src={objetDetoure(a.photos[0].image)} alt="" loading="lazy" />
                <span className="prix">{Number(a.prix_jour)} DT</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <Villes parVille={apercu?.par_ville} />

      {/* les vrais membres, chacun derrière sa porte */}
      {user && members?.results.length > 0 && (
        <section className="voisins" aria-labelledby="vo-titre">
          <div className="wrap">
            <div className="page-head">
              <h2 id="vo-titre">{t('Vos voisins sur RENTILI.')}</h2>
              <Link className="btn ghost" to="/membres">{t('Voir tous les membres')}</Link>
            </div>
            <div className="member-grid">{members.results.slice(0, 6).map((m) => <MemberCard key={m.id} member={m} />)}</div>
          </div>
        </section>
      )}

      <section className="questions" aria-labelledby="qu-titre">
        <div className="wrap">
          <h2 id="qu-titre">{t('Avant de vous lancer.')}</h2>
          <div>
            {FAQ.map(([q, a]) => (
              <details key={q} name="faq"><summary>{t(q)}</summary><p>{t(a)}</p></details>
            ))}
          </div>
        </div>
      </section>

      <Paillasson cta={cta} />
    </div>
  )
}
