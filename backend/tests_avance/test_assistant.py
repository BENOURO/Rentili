"""Zven : réponses locales (sans Gemini) et recherche dans les vraies annonces."""
from decimal import Decimal

import pytest
from django.core.cache import cache
from rest_framework.test import APIClient

from reservations.models import Annonce, Categorie
from users.models import User

URL = "/api/ia/assistant/"


@pytest.fixture(autouse=True)
def cache_vide():
    cache.clear()  # le compteur de messages (60/h) repart de zéro à chaque test


@pytest.fixture
def annonces(db):
    karim = User.objects.create_user("karim@test.tn", "pass-12345", first_name="Karim")
    camping = Categorie.objects.create(nom="Camping")
    photo = Categorie.objects.create(nom="Photo")
    tente = Annonce.objects.create(proprietaire=karim, titre="Tente familiale 4 places", categorie=camping,
                                   ville="Tunis", prix_jour=Decimal("25"), caution=Decimal("150"))
    tente_sfax = Annonce.objects.create(proprietaire=karim, titre="Petite tente 2 places", categorie=camping,
                                        ville="Sfax", prix_jour=Decimal("12"), caution=Decimal("60"))
    canon = Annonce.objects.create(proprietaire=karim, titre="Canon EOS 2000D", categorie=photo,
                                   ville="Sfax", prix_jour=Decimal("40"), caution=Decimal("400"))
    Annonce.objects.create(proprietaire=karim, titre="Tente cachée", categorie=camping, ville="Tunis",
                           prix_jour=Decimal("5"), active=False)
    return {"tente": tente, "tente_sfax": tente_sfax, "canon": canon}


def dire(texte, **extra):
    return APIClient().post(URL, {"message": texte, **extra}, format="json")


def test_recherche_par_objet_et_ville(annonces):
    r = dire("Je cherche une tente à Tunis")
    assert r.status_code == 200 and r.data["source"] == "local"
    assert [a["id"] for a in r.data["annonces"]] == [annonces["tente"].pk]  # pas Sfax, pas l'annonce inactive
    assert "Tente familiale 4 places (Tunis, 25 DT/jour)" in r.data["reponse"]


def test_synonyme_et_budget(annonces):
    r = dire("il me faut du matériel de camping, moins de 20 dinars")
    assert [a["id"] for a in r.data["annonces"]] == [annonces["tente_sfax"].pk]
    r = dire("vous avez un appareil photo ?")
    assert [a["id"] for a in r.data["annonces"]] == [annonces["canon"].pk]


def test_questions_frequentes(annonces):
    assert "rendue au retour" in dire("c'est quoi la caution ?").data["reponse"]
    assert "Rien n'est payé" in dire("je dois payer quand ?").data["reponse"]
    assert "Mot de passe oublié" in dire("j'ai oublié mon mot de passe").data["reponse"]
    assert dire("bonjour").data["reponse"].startswith("Salut ! Moi c'est Zven")


def test_rien_trouve_et_hors_sujet_reste_utile(annonces):
    rep = dire("je cherche un kayak").data["reponse"]
    assert "Je n'ai rien trouvé" in rep and "camping (2)" in rep  # il dit ce qu'on trouve vraiment
    rep = dire("quel temps fera-t-il demain ?").data["reponse"]
    assert rep.startswith("Je suis l'assistant de RENTILI") and "photo (1)" in rep


def test_anglais_et_demandes_hors_perimetre(annonces):
    r = dire("i want to buy a house")
    assert r.data["reponse"].startswith("RENTILI doesn't list houses") and r.data["suggestions"][0] == "I need a tent"
    r = dire("I need a tent in Tunis")
    assert [a["id"] for a in r.data["annonces"]] == [annonces["tente"].pk] and r.data["reponse"].startswith("I found 1 item")
    assert "on ne vend ni n'achète" in dire("je veux acheter une perceuse neuve").data["reponse"]


def test_message_vide_et_trop_long(db):
    assert dire("   ").status_code == 400
    assert dire("a" * 5000).status_code == 200  # tronqué, pas d'erreur


def test_limite_de_messages(db):
    for _ in range(60):
        dire("bonjour")
    assert dire("bonjour").status_code == 429
