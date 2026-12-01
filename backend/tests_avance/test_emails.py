"""Emails mis en page : version HTML + texte, logo et Kirby joints dans l'email, bienvenue après confirmation."""
import re

from django.core import mail
from rest_framework.test import APIClient

from users import comptes
from users.models import User


def inscrire(api, prenom="raslen"):
    return api.post("/api/auth/register/", {
        "email": "raslen@test.tn", "password": "Motdepasse-solide-42", "first_name": prenom, "last_name": "Ben Ali",
    }, format="json")


def html_de(msg):
    return next(c for c, t in msg.alternatives if t == "text/html")


def test_email_de_verification_html_et_texte(db):
    inscrire(APIClient())
    msg = mail.outbox[0]
    assert msg.subject == "Confirmez votre adresse email sur RENTILI"
    html = html_de(msg)
    lien = re.search(r"/verifier-email/(\S+)", msg.body).group(0)
    assert "Bonjour Raslen," in msg.body and "Bonjour Raslen," in html  # prénom avec majuscule
    assert "Confirmer mon adresse" in html and lien in html  # bouton + lien de secours
    assert "Ce lien expire dans 3 jours." in html
    assert "Plus qu&#x27;un clic pour activer votre compte RENTILI." in html  # texte d'aperçu
    assert "&#x27;" not in msg.body  # la version texte n'est pas échappée comme du HTML


def test_logo_et_kirby_sont_joints_dans_l_email(db):
    inscrire(APIClient())
    msg = mail.outbox[0]
    assert msg.mixed_subtype == "related"
    cids = {p["Content-ID"] for p in msg.attachments if hasattr(p, "get")}
    assert cids == {"<logo>", "<kirby>"}
    html = html_de(msg)
    assert 'src="cid:logo"' in html and 'src="cid:kirby"' in html


def test_bienvenue_envoyee_une_seule_fois_apres_confirmation(db):
    api = APIClient()
    inscrire(api)
    jeton = re.search(r"/verifier-email/(\S+)", mail.outbox[0].body).group(1)
    api.post("/api/auth/verifier-email/", {"token": jeton}, format="json")
    api.post("/api/auth/verifier-email/", {"token": jeton}, format="json")  # le lien rouvert une 2e fois
    sujets = [m.subject for m in mail.outbox]
    assert sujets.count("Bienvenue sur RENTILI !") == 1
    assert "Découvrir les objets" in html_de(mail.outbox[-1])


def test_email_mot_de_passe_oublie(db):
    user = User.objects.create_user("sami@test.tn", "pass-12345", first_name="sami")
    lien = comptes.envoyer_reinitialisation(user)
    msg = mail.outbox[0]
    assert msg.subject == "Réinitialisez votre mot de passe RENTILI"
    assert lien in html_de(msg) and lien in msg.body and "Bonjour Sami," in msg.body


def test_prenom_compose_et_vide(db):
    assert comptes.prenom(User(first_name="jean-luc")) == "Jean-Luc"
    assert comptes.prenom(User(first_name="  ")) == "et bienvenue"
