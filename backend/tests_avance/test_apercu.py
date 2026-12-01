"""Résumé public du catalogue utilisé par la page d'accueil en mouvement."""
from decimal import Decimal

from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework.test import APIClient

from reservations.models import Annonce, Photo

URL = "/api/reservations/annonces/apercu/"
GIF = b"GIF89a\x01\x00\x01\x00\x80\x00\x00\x00\x00\x00\xff\xff\xff!\xf9\x04\x00\x00\x00\x00\x00,\x00\x00\x00\x00\x01\x00\x01\x00\x00\x02\x02D\x01\x00;"


def creer(proprio, titre, ville, prix, photo=False, active=True):
    a = Annonce.objects.create(proprietaire=proprio, titre=titre, ville=ville, prix_jour=Decimal(prix), active=active)
    if photo:
        Photo.objects.create(annonce=a, image=SimpleUploadedFile(f"{titre}.gif", GIF, content_type="image/gif"))
    return a


def test_apercu_public_et_compte_tout_le_catalogue(proprio, settings, tmp_path):
    settings.MEDIA_ROOT = tmp_path
    creer(proprio, "Tente", "Tunis", "25", photo=True)
    creer(proprio, "Sono", "Sousse", "60")
    creer(proprio, "Vélo", "Tunis", "12", photo=True)
    creer(proprio, "Cachée", "Gabès", "999", active=False)
    r = APIClient().get(URL)  # visiteur, sans connexion
    assert r.status_code == 200
    d = r.json()
    assert d["total"] == 3 and d["villes"] == 2
    assert d["par_ville"] == [{"ville": "Tunis", "n": 2}, {"ville": "Sousse", "n": 1}]
    assert Decimal(d["prix_min"]) == 12 and Decimal(d["prix_max"]) == 60
    # les objets avec photo passent devant, la photo est un chemin relatif (même origine)
    assert [v["titre"] for v in d["vedettes"]] == ["Vélo", "Tente", "Sono"]
    assert d["vedettes"][0]["photo"].startswith("/media/") and d["vedettes"][2]["photo"] is None


def test_apercu_limite_a_huit_vedettes(proprio):
    for k in range(11):
        creer(proprio, f"Objet {k}", "Tunis", "10")
    d = APIClient().get(URL).json()
    assert d["total"] == 11 and len(d["vedettes"]) == 8


def test_apercu_catalogue_vide(db):
    d = APIClient().get(URL).json()
    assert d["total"] == 0 and d["vedettes"] == [] and d["prix_min"] is None


def test_apercu_regroupe_les_villes_ecrites_differemment(proprio):
    creer(proprio, "A", "Sfax", "10")
    creer(proprio, "B", "sfax ", "10")
    creer(proprio, "C", "", "10")
    d = APIClient().get(URL).json()
    assert d["villes"] == 1 and d["par_ville"][0]["n"] == 2
