"""python manage.py seed_avance — données de démonstration des fonctionnalités avancées et IA.

À lancer après seed_demo et seed_reservations. Crée :
  - un historique de demandes sur 12 semaines (pour la prévision de la demande et les statistiques),
  - des avis analysés (sentiment + score de fraude), dont un avis suspect en attente de modération,
  - des vues sur les annonces, une période bloquée dans un calendrier,
  - des préférences pour Yasmine (recommandations), des signalements et un message masqué par la modération.
L'analyse utilise ici le repli local (résultats identiques à chaque lancement, aucun appel à Gemini).
"""
import random
from datetime import date, timedelta
from decimal import Decimal

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.test import override_settings
from django.utils import timezone

from administration.models import Signalement
from GestionDesAvis.models import Avis
from GestionDesAvis.views import analyser
from messaging import services
from messaging.models import Conversation
from reservations.models import Annonce, Indisponibilite, Reservation
from users.models import User

S = Reservation.Statut
J = lambda n: date.today() + timedelta(days=n)  # noqa: E731

# (index annonce, locataire, note, commentaire) — avis laissés sur des locations terminées de l'historique
AVIS = [
    (0, "yasmine@rentili.tn", 5, "Perceuse en parfait état, batteries chargées. Karim est ponctuel et sympa, je recommande !"),
    (0, "ines@rentili.tn", 4, "Bonne perceuse, efficace. Juste un embout manquant mais rien de grave."),
    (1, "mehdi@rentili.tn", 5, "Tente propre et facile à monter, parfaite pour notre week-end à Ain Draham."),
    (1, "salma@rentili.tn", 2, "Tente sale à la récupération et une sardine manquante. Déçue."),
    (2, "ines@rentili.tn", 5, "Appareil impeccable, Sami m'a expliqué les réglages. Photos superbes."),
    (3, "karim@rentili.tn", 4, "Sono puissante, les micros marchent bien. Inès est très agréable."),
    (4, "yasmine@rentili.tn", 3, "Tondeuse correcte, un peu bruyante."),
    (5, "ines@rentili.tn", 5, "Poussette pratique et neuve, Salma est adorable. Merci !"),
]
AVIS_SUSPECT = (3, "mehdi@rentili.tn", 5, "NUL NUL NUL arnaque, contactez moi au 22 145 870 pour mieux !!!!!!")


class Command(BaseCommand):
    help = "Données de démonstration des fonctionnalités avancées et IA (après seed_demo et seed_reservations)."

    @override_settings(GEMINI_API_KEY="")
    @transaction.atomic
    def handle(self, *args, **opts):
        random.seed(2026)
        users = {u.email: u for u in User.objects.all()}
        annonces = list(Annonce.objects.order_by("pk"))
        if len(annonces) < 6 or "yasmine@rentili.tn" not in users:
            raise CommandError("Lancez d'abord seed_demo puis seed_reservations.")
        Avis.objects.all().delete()
        Signalement.objects.all().delete()
        Indisponibilite.objects.all().delete()
        Conversation.objects.all().delete()

        # 1. Historique : 12 semaines de locations terminées, avec une demande qui monte pour le camping
        locataires = [users[e] for e in ("yasmine@rentili.tn", "mehdi@rentili.tn", "ines@rentili.tn",
                                          "salma@rentili.tn", "karim@rentili.tn", "omar@rentili.tn")]
        poids = [3, 1, 2, 1, 1, 1]  # perceuse, tente, appareil photo, sono, tondeuse, poussette
        historique = []
        for semaine in range(12, 0, -1):
            nb = 2 + (12 - semaine) // 3
            for _ in range(nb):
                i = random.choices(range(6), weights=[p + (2 if k == 1 and semaine < 6 else 0)
                                                      for k, p in enumerate(poids)])[0]
                a = annonces[i]
                loc = random.choice([u for u in locataires if u.pk != a.proprietaire_id])
                debut = J(-7 * semaine + random.randint(0, 3))
                fin = debut + timedelta(days=random.randint(0, 2))
                statut = random.choices([S.TERMINEE, S.REFUSEE, S.ANNULEE], weights=[7, 2, 1])[0]
                r = Reservation.objects.create(annonce=a, locataire=loc, date_debut=debut, date_fin=fin, statut=statut,
                                               prix_total=Reservation.calculer_prix(a, debut, fin), caution=a.caution)
                cree = timezone.now() - timedelta(weeks=semaine, days=random.randint(1, 4))
                Reservation.objects.filter(pk=r.pk).update(date_creation=cree)
                historique.append(r)

        # 2. Avis analysés automatiquement (sentiment US19, fraude US35)
        def location_terminee(i, email):
            a, u = annonces[i], users[email]
            r = Reservation.objects.filter(annonce=a, locataire=u, statut=S.TERMINEE).exclude(
                pk__in=Avis.objects.values_list("reservation_id", flat=True)).first()
            if r is None:
                debut = J(-30 - random.randint(0, 20))
                r = Reservation.objects.create(annonce=a, locataire=u, date_debut=debut, date_fin=debut + timedelta(days=1),
                                               statut=S.TERMINEE, prix_total=a.prix_jour * 2, caution=a.caution)
            return r

        for i, email, note, texte in AVIS + [AVIS_SUSPECT]:
            r = location_terminee(i, email)
            avis = Avis.objects.create(note=note, commentaire=texte, utilisateur_id=users[email].pk,
                                       annonce_id=annonces[i].pk, reservation_id=r.pk)
            analyser(avis, users[email])

        # 3. Vues (US20), calendrier (US27), préférences (US11)
        for a in annonces:
            nb = a.reservations.count()
            Annonce.objects.filter(pk=a.pk).update(vues=nb * random.randint(4, 9) + random.randint(5, 30))
        Indisponibilite.objects.create(annonce=annonces[1], date_debut=J(30), date_fin=J(34), motif="Je pars camper")
        yasmine = users["yasmine@rentili.tn"]
        yasmine.pref_categories, yasmine.pref_ville, yasmine.pref_budget_max = ["Camping", "Photo"], "Tunis", Decimal("45")
        yasmine.save(update_fields=["pref_categories", "pref_ville", "pref_budget_max"])

        # 4. Messagerie : un message dont la modération a masqué le numéro (US43)
        conv, _ = services.start_conversation(users["mehdi@rentili.tn"], annonces[2].proprietaire_id, annonces[2].pk,
                                              annonces[2].titre, "Bonjour Sami, l'appareil est libre samedi ?")
        services.send_message(conv, users["sami@rentili.tn"], "Oui, il est libre. Vous pouvez réserver sur RENTILI.")
        services.send_message(conv, users["mehdi@rentili.tn"],
                              "Super. On peut régler en dehors du site ? Appelle-moi sur WhatsApp au 22 987 654.")

        conv2, _ = services.start_conversation(yasmine, annonces[0].proprietaire_id, annonces[0].pk, annonces[0].titre,
                                               "Bonjour Karim, la perceuse est-elle libre ce week-end ? Il me faut aussi des forets béton.")
        services.send_message(conv2, users["karim@rentili.tn"], "Bonjour Yasmine, oui elle est libre, et les forets béton sont dans le coffret.")

        # 5. Signalements à traiter (US33 / US34)
        suspect = Avis.objects.get(commentaire=AVIS_SUSPECT[3])
        Signalement.objects.create(auteur=users["ines@rentili.tn"], cible_type="AVIS", cible_id=suspect.pk, motif="FAUX",
                                   description="Je n'ai jamais eu de problème avec ce membre, cet avis est faux.")
        Signalement.objects.create(auteur=users["omar@rentili.tn"], cible_type="ANNONCE", cible_id=annonces[5].pk,
                                   motif="AUTRE", description="Les photos ne semblent pas correspondre à l'objet.")

        self.stdout.write(self.style.SUCCESS(
            f"{len(historique)} réservations d'historique, {Avis.objects.count()} avis analysés "
            f"({Avis.objects.filter(statut='EN_ATTENTE').count()} en attente de modération), 2 signalements, "
            "1 message masqué. Espace administrateur : admin@rentili.tn / rentili2026"
        ))
