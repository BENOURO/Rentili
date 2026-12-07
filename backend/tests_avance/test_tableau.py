from datetime import date, timedelta
from decimal import Decimal

import pytest
from rest_framework.test import APIClient

from reservations.models import Annonce, Reservation
from users.models import User


@pytest.fixture
def gens(db):
    proprio = User.objects.create_user(email="p@t.tn", password="x12345678!", first_name="Paul", email_verified=True,
                                       bio="Bonjour", city="Tunis")
    loc = User.objects.create_user(email="l@t.tn", password="x12345678!", first_name="Lina")
    annonce = Annonce.objects.create(proprietaire=proprio, titre="Tente", ville="Tunis", prix_jour=Decimal("20"))
    d = date.today()
    for i in range(3):
        Reservation.objects.create(annonce=annonce, locataire=loc, date_debut=d + timedelta(days=10 * i),
                                   date_fin=d + timedelta(days=10 * i + 1), statut=Reservation.Statut.ACCEPTEE,
                                   prix_total=Decimal("40"), caution=Decimal("0"))
    return proprio, loc


def client_de(user):
    c = APIClient()
    c.force_authenticate(user)
    return c


def test_tableau_proprietaire(gens):
    proprio, _ = gens
    r = client_de(proprio).get("/api/users/me/tableau/")
    assert r.status_code == 200
    d = r.data
    assert d["pretees"] == 3 and d["empruntees"] == 0 and d["gains"] == 120.0 and d["annonces"] == 1
    assert len(d["gains_mois"]) == 6 and d["gains_mois"][-1]["total"] >= 40
    assert 0 < d["completion"] < 100
    badges = {b["code"]: b for b in d["badges"]}
    assert badges["premiere_location"]["obtenu"] and badges["verifie"]["obtenu"] and badges["proprietaire"]["obtenu"]
    assert not badges["cinq_locations"]["obtenu"] and badges["cinq_locations"]["progression"] == 0.6
    assert badges["repond_vite"]["obtenu"]  # décisions immédiates dans le test


def test_tableau_locataire(gens):
    _, loc = gens
    d = client_de(loc).get("/api/users/me/tableau/").data
    assert d["empruntees"] == 3 and d["pretees"] == 0 and d["gains"] == 0
    assert not {b["code"]: b for b in d["badges"]}["verifie"]["obtenu"]


def test_tableau_prive(db):
    assert APIClient().get("/api/users/me/tableau/").status_code == 401


def test_signal_ecriture(gens):
    from messaging.models import Conversation
    proprio, loc = gens
    conv = Conversation.objects.create(starter=loc, recipient=proprio, listing_id=1, listing_title="Tente")
    assert client_de(loc).post(f"/api/messaging/conversations/{conv.pk}/ecrit/").status_code == 204
    intrus = User.objects.create_user(email="i@t.tn", password="x12345678!")
    assert client_de(intrus).post(f"/api/messaging/conversations/{conv.pk}/ecrit/").status_code == 404
