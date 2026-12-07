from datetime import date, timedelta
from decimal import Decimal

import pytest
from rest_framework.test import APIClient

from reservations.models import Annonce, Categorie, Reservation
from users.models import User

J = lambda n: date.today() + timedelta(days=n)  # noqa: E731


def client_pour(user):
    c = APIClient()
    c.force_authenticate(user)
    return c


@pytest.fixture
def proprio(db):
    return User.objects.create_user("proprio@test.tn", "pass-12345", first_name="Nour", last_name="Kefi", city="Tunis")


@pytest.fixture
def locataire(db):
    return User.objects.create_user("loc@test.tn", "pass-12345", first_name="Aziz", last_name="Mansour", city="Sfax")


@pytest.fixture
def admin(db):
    return User.objects.create_user("admin@test.tn", "pass-12345", first_name="Admin", is_staff=True)


@pytest.fixture
def bricolage(db):
    return Categorie.objects.create(nom="Bricolage")


@pytest.fixture
def annonce(proprio, bricolage):
    return Annonce.objects.create(proprietaire=proprio, titre="Perceuse Bosch", categorie=bricolage, ville="Tunis",
                                  prix_jour=Decimal("15"), caution=Decimal("100"))


@pytest.fixture
def terminee(annonce, locataire):
    return Reservation.objects.create(annonce=annonce, locataire=locataire, date_debut=J(-5), date_fin=J(-3),
                                      statut=Reservation.Statut.TERMINEE, prix_total=Decimal("45"), caution=Decimal("100"))
