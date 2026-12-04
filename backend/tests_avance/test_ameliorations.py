"""Améliorations : dernière visite, favoris, alertes, badge « disponible aujourd'hui », profils vérifiés, photos de l'état."""
from datetime import timedelta

import pytest
from django.core import mail
from django.core.files.uploadedfile import SimpleUploadedFile
from django.utils import timezone
from rest_framework.test import APIClient

from reservations.models import Alerte, Annonce, Favori, Indisponibilite, PhotoEtat, Reservation
from users.models import User

from .conftest import J, client_pour

GIF = b"GIF89a\x01\x00\x01\x00\x80\x00\x00\x00\x00\x00\xff\xff\xff!\xf9\x04\x00\x00\x00\x00\x00,\x00\x00\x00\x00\x01\x00\x01\x00\x00\x02\x02D\x01\x00;"
gif = lambda nom="p.gif": SimpleUploadedFile(nom, GIF, content_type="image/gif")  # noqa: E731


# ---------- dernière visite ----------
def test_connexion_garde_la_visite_precedente(locataire):
    avant = timezone.now() - timedelta(days=3)
    User.objects.filter(pk=locataire.pk).update(last_login=avant)
    r = APIClient().post("/api/auth/login/", {"email": "loc@test.tn", "password": "pass-12345"}, format="json")
    assert r.status_code == 200
    locataire.refresh_from_db()
    assert locataire.visite_precedente == avant and locataire.last_login > avant


def test_resume_depuis_la_derniere_visite(locataire, proprio, bricolage):
    locataire.visite_precedente = timezone.now() - timedelta(hours=1)
    locataire.save(update_fields=["visite_precedente"])
    Annonce.objects.create(proprietaire=proprio, titre="Scie sauteuse", ville="Tunis", prix_jour=12, categorie=bricolage)
    d = client_pour(locataire).get("/api/users/me/resume/").json()["depuis_derniere_visite"]
    assert d["total"] == 1 and d["objets"][0]["titre"] == "Scie sauteuse"


def test_premiere_visite_sans_historique(locataire):
    assert client_pour(locataire).get("/api/users/me/resume/").json()["depuis_derniere_visite"] is None


# ---------- favoris ----------
def test_favoris(locataire, annonce):
    c = client_pour(locataire)
    assert c.post(f"/api/reservations/annonces/{annonce.pk}/favori/").status_code == 201
    assert c.post(f"/api/reservations/annonces/{annonce.pk}/favori/").status_code == 201  # deux fois : pas de doublon
    assert c.get("/api/reservations/favoris/ids/").json() == [annonce.pk]
    assert c.get("/api/reservations/favoris/").json()["results"][0]["id"] == annonce.pk
    assert c.delete(f"/api/reservations/annonces/{annonce.pk}/favori/").status_code == 204
    assert not Favori.objects.exists()


def test_pas_son_propre_objet_en_favori(proprio, annonce):
    assert client_pour(proprio).post(f"/api/reservations/annonces/{annonce.pk}/favori/").status_code == 400


def test_favoris_reserves_aux_connectes(annonce):
    assert APIClient().get("/api/reservations/favoris/").status_code == 401


# ---------- alertes ----------
@pytest.fixture
def email_memoire(settings):
    settings.EMAIL_BACKEND = "django.core.mail.backends.locmem.EmailBackend"


def test_alerte_prevenue_a_la_publication(locataire, proprio, bricolage, email_memoire):
    c = client_pour(locataire)
    r = c.post("/api/reservations/alertes/", {"recherche": "scie", "ville": "Tunis", "prix_max": "20"}, format="json")
    assert r.status_code == 201
    client_pour(proprio).post("/api/reservations/annonces/", {"titre": "Scie circulaire", "description": "Très bonne scie",
                              "ville": "Tunis", "prix_jour": "15", "caution": "50", "categorie_id": bricolage.pk})
    client_pour(proprio).post("/api/reservations/annonces/", {"titre": "Scie de luxe", "description": "Chère",
                              "ville": "Tunis", "prix_jour": "40", "caution": "50"})  # trop chère : pas d'email
    assert len(mail.outbox) == 1 and "Scie circulaire" in mail.outbox[0].subject
    assert mail.outbox[0].to == ["loc@test.tn"] and Alerte.objects.get().nb_envois == 1


def test_alerte_en_pause_et_proprietaire(locataire, proprio, email_memoire):
    a = Alerte.objects.create(user=locataire, recherche="tente", active=False)
    Alerte.objects.create(user=proprio, recherche="tente")  # le propriétaire ne reçoit pas sa propre annonce
    client_pour(proprio).post("/api/reservations/annonces/", {"titre": "Tente 2 places", "description": "Légère",
                              "ville": "Sfax", "prix_jour": "20", "caution": "50"})
    assert len(mail.outbox) == 0
    assert client_pour(locataire).patch(f"/api/reservations/alertes/{a.pk}/", {"active": True}, format="json").status_code == 200


def test_alerte_vide_refusee(locataire):
    assert client_pour(locataire).post("/api/reservations/alertes/", {"recherche": " "}, format="json").status_code == 400


# ---------- disponible aujourd'hui ----------
def test_badge_disponible_aujourdhui(locataire, annonce, proprio, bricolage):
    autre = Annonce.objects.create(proprietaire=proprio, titre="Ponceuse", ville="Tunis", prix_jour=9, categorie=bricolage)
    Reservation.objects.create(annonce=annonce, locataire=locataire, date_debut=J(0), date_fin=J(1),
                               statut=Reservation.Statut.ACCEPTEE, prix_total=30, caution=100)
    liste = {a["id"]: a["libre_aujourdhui"] for a in APIClient().get("/api/reservations/annonces/").json()["results"]}
    assert liste == {annonce.pk: False, autre.pk: True}
    Indisponibilite.objects.create(annonce=autre, date_debut=J(0), date_fin=J(0))
    assert APIClient().get(f"/api/reservations/annonces/{autre.pk}/").json()["libre_aujourdhui"] is False
    assert APIClient().get("/api/reservations/annonces/?libre_aujourdhui=true").json()["count"] == 0


# ---------- profils vérifiés ----------
def test_badge_verifie(locataire, proprio, annonce):
    User.objects.filter(pk=proprio.pk).update(email_verified=True)
    assert APIClient().get(f"/api/reservations/annonces/{annonce.pk}/").json()["proprietaire"]["verifie"] is True
    assert client_pour(locataire).get(f"/api/users/{proprio.pk}/").json()["verifie"] is True


# ---------- photos de l'état ----------
def test_photos_etat(locataire, proprio, annonce, admin, settings, tmp_path):
    settings.MEDIA_ROOT = tmp_path
    resa = Reservation.objects.create(annonce=annonce, locataire=locataire, date_debut=J(2), date_fin=J(3),
                                      statut=Reservation.Statut.ACCEPTEE, prix_total=30, caution=100)
    url = f"/api/reservations/{resa.pk}/photos-etat/"
    r = client_pour(locataire).post(url, {"moment": "DEPART", "image": gif(), "note": "Rayure à gauche"}, format="multipart")
    assert r.status_code == 201 and r.json()["auteur"]["id"] == locataire.pk
    assert len(client_pour(proprio).get(url).json()) == 1  # le propriétaire la voit aussi
    assert client_pour(admin).get(url).status_code == 403  # personne d'autre
    pid = PhotoEtat.objects.get().pk
    assert client_pour(proprio).delete(f"/api/reservations/photos-etat/{pid}/").status_code == 404  # pas l'auteur
    assert client_pour(locataire).delete(f"/api/reservations/photos-etat/{pid}/").status_code == 204


def test_photos_etat_seulement_apres_acceptation(locataire, annonce):
    resa = Reservation.objects.create(annonce=annonce, locataire=locataire, date_debut=J(2), date_fin=J(3),
                                      prix_total=30, caution=100)
    r = client_pour(locataire).post(f"/api/reservations/{resa.pk}/photos-etat/", {"moment": "DEPART", "image": gif()}, format="multipart")
    assert r.status_code == 400
