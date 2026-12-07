"""Ajoute les photos de démonstration aux annonces qui n'en ont pas, sans rien supprimer.

    python manage.py ajouter_photos_demo

Utile quand la base a été remplie avant l'ajout des photos (seed_reservations, lui, efface tout).
L'annonce est reconnue par un mot de son titre.
"""
from django.core.files import File
from django.core.management.base import BaseCommand

from reservations.models import Annonce, Photo

from .seed_reservations import DOSSIER_PHOTOS

# mot cherché dans le titre (en minuscules) -> photo de seed_photos
MOTS = {
    "perceuse": "perceuse.jpg",
    "tente": "tente.jpg",
    "canon": "appareil.jpg",
    "appareil": "appareil.jpg",
    "sono": "sono.jpg",
    "tondeuse": "tondeuse.jpg",
    "poussette": "poussette.jpg",
}


class Command(BaseCommand):
    help = "Ajoute les photos de démonstration aux annonces sans photo (ne supprime rien)."

    def handle(self, *args, **options):
        ajoutees = 0
        for annonce in Annonce.objects.filter(photos__isnull=True).distinct():
            titre = annonce.titre.lower()
            nom = next((photo for mot, photo in MOTS.items() if mot in titre), None)
            chemin = DOSSIER_PHOTOS / nom if nom else None
            if not chemin or not chemin.exists():
                self.stdout.write(f"  sans photo de démo : {annonce.titre}")
                continue
            with chemin.open("rb") as f:
                Photo.objects.create(annonce=annonce, image=File(f, name=nom), ordre=0)
            ajoutees += 1
            self.stdout.write(f"  + {annonce.titre} <- {nom}")
        self.stdout.write(self.style.SUCCESS(f"{ajoutees} photo(s) ajoutée(s)."))
