"""Réserver en discutant avec Zven : lecture des dates, disponibilité, alternative, confirmation."""
from datetime import date, timedelta

import pytest
from django.core.cache import cache
from rest_framework.test import APIClient

from ia.reservation_chat import extraire_dates
from reservations.models import Indisponibilite, Reservation

from .conftest import J, client_pour

URL = "/api/ia/assistant/"
jm = lambda d: d.strftime("%d/%m/%Y")  # noqa: E731


@pytest.fixture(autouse=True)
def sans_gemini(settings):
    settings.GEMINI_API_KEY = ""
    cache.clear()


# ---------- lecture des dates (lundi 30 novembre 2026 comme « aujourd'hui ») ----------
LUNDI = date(2026, 11, 30)


@pytest.mark.parametrize("message, attendu", [
    ("Je veux la sono samedi", (date(2026, 12, 5), date(2026, 12, 5))),
    ("sono demain", (date(2026, 12, 1), date(2026, 12, 1))),
    ("la tente ce week-end", (date(2026, 12, 5), date(2026, 12, 6))),
    ("du 5 au 7 décembre", (date(2026, 12, 5), date(2026, 12, 7))),
    ("le 12/12", (date(2026, 12, 12), date(2026, 12, 12))),
    ("samedi et dimanche", (date(2026, 12, 5), date(2026, 12, 6))),
    ("samedi pour 3 jours", (date(2026, 12, 5), date(2026, 12, 7))),
    ("I want it next friday", (date(2026, 12, 4), date(2026, 12, 4))),
    ("from Dec 5 to Dec 8", (date(2026, 12, 5), date(2026, 12, 8))),
    ("du 2 décembre au 4 janvier", (date(2026, 12, 2), date(2027, 1, 4))),
    ("le 3 mars", (date(2027, 3, 3), date(2027, 3, 3))),  # mars est passé cette année : l'an prochain
])
def test_extraire_dates(message, attendu):
    assert extraire_dates(message, LUNDI) == attendu


@pytest.mark.parametrize("message", ["Comment marche la caution ?", "sono 300W à moins de 70", "bonjour"])
def test_pas_de_date(message):
    assert extraire_dates(message, LUNDI) is None


# ---------- avec l'API ----------
def test_objet_libre_reservation_preparee(locataire, annonce):
    d = J(10)
    r = client_pour(locataire).post(URL, {"message": f"Je veux réserver la perceuse du {jm(d)} au {jm(d + timedelta(days=2))}"}, format="json")
    assert r.status_code == 200
    resa = r.json()["reservation"]
    assert resa["annonce_id"] == annonce.pk and resa["disponible"] and resa["connecte"]
    assert resa["jours"] == 3 and resa["total"] == 45 and resa["caution"] == 100
    assert "libre" in r.json()["reponse"]


def test_confirmer_cree_la_vraie_demande(locataire, annonce):
    """Le bouton « Confirmer » du chat envoie exactement ce que Zven a préparé."""
    c = client_pour(locataire)
    resa = c.post(URL, {"message": f"perceuse le {jm(J(12))}"}, format="json").json()["reservation"]
    r = c.post("/api/reservations/", {"annonce_id": resa["annonce_id"], "date_debut": resa["date_debut"],
                                      "date_fin": resa["date_fin"]}, format="json")
    assert r.status_code == 201 and r.json()["statut"] == Reservation.Statut.EN_ATTENTE


def test_objet_pris_propose_les_prochaines_dates_libres(locataire, annonce, admin):
    Reservation.objects.create(annonce=annonce, locataire=admin, date_debut=J(10), date_fin=J(11),
                               statut=Reservation.Statut.ACCEPTEE, prix_total=30, caution=100)
    Indisponibilite.objects.create(annonce=annonce, date_debut=J(12), date_fin=J(12))
    resa = client_pour(locataire).post(URL, {"message": f"je veux la perceuse le {jm(J(10))}"}, format="json").json()["reservation"]
    assert not resa["disponible"] and resa["raison"] == "pris"
    # le 11 est réservé, le 12 bloqué par le propriétaire : premier jour libre = J(13)
    assert resa["alternative"]["date_debut"] == J(13).isoformat() and resa["alternative"]["total"] == 15


def test_suite_de_conversation(locataire, annonce):
    """« Je cherche une perceuse » puis juste une date : Zven retrouve l'objet dans l'historique."""
    historique = [{"role": "user", "texte": "Je cherche une perceuse"}, {"role": "zven", "texte": "Voici…"}]
    r = client_pour(locataire).post(URL, {"message": f"le {jm(J(9))}", "historique": historique}, format="json")
    assert r.json()["reservation"]["annonce_id"] == annonce.pk


def test_visiteur_non_connecte(annonce):
    resa = APIClient().post(URL, {"message": f"je veux la perceuse le {jm(J(9))}"}, format="json").json()["reservation"]
    assert resa["disponible"] and not resa["connecte"]


def test_pas_son_propre_objet(proprio, annonce):
    r = client_pour(proprio).post(URL, {"message": f"je veux la perceuse le {jm(J(9))}"}, format="json").json()
    assert r["reservation"] is None and "propre objet" in r["reponse"]


def test_en_anglais(locataire, annonce):
    r = client_pour(locataire).post(URL, {"message": f"I want to book the drill on {jm(J(9))}"}, format="json").json()
    assert r["reservation"]["disponible"] and "free" in r["reponse"]


def test_question_sans_date_reste_une_question(locataire, annonce):
    r = client_pour(locataire).post(URL, {"message": "Comment marche la caution ?"}, format="json").json()
    assert r.get("reservation") is None and "caution" in r["reponse"].lower()
