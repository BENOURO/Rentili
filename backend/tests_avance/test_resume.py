"""Résumé « ce qui compte aujourd'hui », affiché juste après la connexion."""
from rest_framework.test import APIClient

from reservations.models import Annonce, Reservation

from .conftest import J, client_pour

URL = "/api/users/me/resume/"


def test_resume_reserve_aux_connectes(db):
    assert APIClient().get(URL).status_code == 401


def test_resume_compte_ce_qui_attend(proprio, locataire, annonce):
    Reservation.objects.create(annonce=annonce, locataire=locataire, date_debut=J(3), date_fin=J(4),
                               statut=Reservation.Statut.ACCEPTEE, prix_total=30, caution=100)
    Reservation.objects.create(annonce=annonce, locataire=locataire, date_debut=J(9), date_fin=J(9),
                               statut=Reservation.Statut.EN_ATTENTE, prix_total=15, caution=100)
    d = client_pour(proprio).get(URL).json()
    assert d["prenom"] == "Nour" and d["demandes_recues"] == 1 and d["messages_non_lus"] == 0
    p = d["prochaine_location"]
    assert p["annonce_id"] == annonce.pk and p["dans_jours"] == 3 and p["role"] == "proprietaire" and not p["en_cours"]
    loc = client_pour(locataire).get(URL).json()
    assert loc["demandes_envoyees"] == 1 and loc["prochaine_location"]["role"] == "locataire"


def test_nouveaux_objets_dans_sa_ville(proprio, locataire, bricolage):
    Annonce.objects.create(proprietaire=proprio, titre="Scie", ville="sfax", prix_jour=10, categorie=bricolage)
    Annonce.objects.create(proprietaire=proprio, titre="Pince", ville="Tunis", prix_jour=5, categorie=bricolage)
    d = client_pour(locataire).get(URL).json()  # Aziz habite à Sfax
    assert d["ville"] == "Sfax" and d["nouveaux_pres"] == 1


def test_rien_a_signaler(locataire):
    d = client_pour(locataire).get(URL).json()
    assert d["prochaine_location"] is None and d["demandes_recues"] == 0 and d["nouveaux_pres"] == 0
