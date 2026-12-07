"""US07 à US11 — fonctionnalités avancées du module « Gestion des utilisateurs »."""
import json
import re
from unittest import mock

from django.core import mail
from rest_framework.test import APIClient

from users.models import User

from .conftest import client_pour


def inscrire(api, email="nouveau@test.tn"):
    return api.post("/api/auth/register/", {"email": email, "password": "Rentili-2026!", "first_name": "Sami",
                                            "last_name": "Trabelsi"}, format="json")


# --- US07 : vérification de l'email ------------------------------------------------------------

def test_inscription_envoie_un_email_de_verification(db):
    r = inscrire(APIClient())
    assert r.status_code == 201
    assert r.data["user"]["email_verified"] is False
    assert len(mail.outbox) == 1 and "/verifier-email/" in mail.outbox[0].body


def test_le_lien_confirme_l_adresse(db):
    api = APIClient()
    inscrire(api)
    jeton = re.search(r"/verifier-email/(\S+)", mail.outbox[0].body).group(1)
    r = api.post("/api/auth/verifier-email/", {"token": jeton}, format="json")
    assert r.status_code == 200
    assert User.objects.get(email="nouveau@test.tn").email_verified


def test_un_faux_jeton_est_refuse(db):
    r = APIClient().post("/api/auth/verifier-email/", {"token": "faux"}, format="json")
    assert r.status_code == 400


def test_renvoyer_le_lien(locataire):
    locataire.email_verified = False
    locataire.save()
    r = client_pour(locataire).post("/api/auth/verifier-email/renvoyer/")
    assert r.status_code == 200 and len(mail.outbox) == 1


# --- US08 : mot de passe oublié ----------------------------------------------------------------

def test_mot_de_passe_oublie_ne_revele_pas_si_le_compte_existe(locataire):
    api = APIClient()
    a = api.post("/api/auth/mot-de-passe-oublie/", {"email": "loc@test.tn"}, format="json")
    b = api.post("/api/auth/mot-de-passe-oublie/", {"email": "inconnu@test.tn"}, format="json")
    assert a.status_code == b.status_code == 200
    assert a.data["detail"] == b.data["detail"]
    assert len(mail.outbox) == 1


def test_reinitialiser_le_mot_de_passe_une_seule_fois(locataire):
    api = APIClient()
    api.post("/api/auth/mot-de-passe-oublie/", {"email": "loc@test.tn"}, format="json")
    uid, jeton = re.search(r"/reinitialiser/([^/]+)/(\S+)", mail.outbox[0].body).groups()
    r = api.post("/api/auth/reinitialiser/", {"uid": uid, "token": jeton, "password": "Nouveau-Mdp-2026"}, format="json")
    assert r.status_code == 200
    assert api.post("/api/auth/login/", {"email": "loc@test.tn", "password": "Nouveau-Mdp-2026"}, format="json").status_code == 200
    again = api.post("/api/auth/reinitialiser/", {"uid": uid, "token": jeton, "password": "Autre-Mdp-2026"}, format="json")
    assert again.status_code == 400  # le lien ne sert qu'une fois


def test_reinitialisation_refuse_un_mot_de_passe_faible(locataire):
    api = APIClient()
    api.post("/api/auth/mot-de-passe-oublie/", {"email": "loc@test.tn"}, format="json")
    uid, jeton = re.search(r"/reinitialiser/([^/]+)/(\S+)", mail.outbox[0].body).groups()
    r = api.post("/api/auth/reinitialiser/", {"uid": uid, "token": jeton, "password": "123"}, format="json")
    assert r.status_code == 400 and "password" in r.data


# --- US10 : connexion Google -------------------------------------------------------------------

def reponse_google(**info):
    corps = {"aud": "client-test.apps.googleusercontent.com", "sub": "1234567890", "email": "salma@gmail.com",
             "email_verified": "true", "given_name": "Salma", "family_name": "Jaziri", **info}
    rep = mock.MagicMock()
    rep.read.return_value = json.dumps(corps).encode()
    rep.__enter__.return_value = rep
    return rep


def test_google_cree_le_compte_puis_le_retrouve(db):
    api = APIClient()
    with mock.patch("users.comptes.urllib.request.urlopen", return_value=reponse_google()):
        r1 = api.post("/api/auth/google/", {"credential": "jeton"}, format="json")
        r2 = api.post("/api/auth/google/", {"credential": "jeton"}, format="json")
    assert r1.status_code == 201 and r1.data["cree"] is True and "access" in r1.data
    assert r2.status_code == 200 and r2.data["cree"] is False
    user = User.objects.get(email="salma@gmail.com")
    assert user.email_verified and user.google_sub == "1234567890" and not user.has_usable_password()


def test_google_lie_un_compte_existant_par_email(locataire):
    with mock.patch("users.comptes.urllib.request.urlopen", return_value=reponse_google(email="loc@test.tn")):
        r = APIClient().post("/api/auth/google/", {"credential": "jeton"}, format="json")
    assert r.status_code == 200 and r.data["user"]["id"] == locataire.pk


def test_google_refuse_un_jeton_d_une_autre_application(db):
    with mock.patch("users.comptes.urllib.request.urlopen", return_value=reponse_google(aud="autre-app")):
        r = APIClient().post("/api/auth/google/", {"credential": "jeton"}, format="json")
    assert r.status_code == 400


# --- US11 : préférences ------------------------------------------------------------------------

def test_preferences(locataire, bricolage):
    c = client_pour(locataire)
    r = c.put("/api/users/me/preferences/", {"pref_categories": ["Bricolage"], "pref_ville": "Tunis",
                                             "pref_budget_max": "30"}, format="json")
    assert r.status_code == 200
    assert c.get("/api/users/me/preferences/").data["pref_categories"] == ["Bricolage"]


def test_preferences_categorie_inconnue(locataire):
    r = client_pour(locataire).patch("/api/users/me/preferences/", {"pref_categories": ["Fusées"]}, format="json")
    assert r.status_code == 400
