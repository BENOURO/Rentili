"""python manage.py tester_gemini — vérifie que la clé Gemini de backend/.env fonctionne vraiment."""
from django.conf import settings
from django.core.management.base import BaseCommand

from ia import gemini


class Command(BaseCommand):
    help = "Envoie une petite question à Gemini et dit si la clé de .env marche."

    def handle(self, *args, **options):
        cle = settings.GEMINI_API_KEY.strip()
        if not cle:
            self.stdout.write(self.style.ERROR("Aucune clé : GEMINI_API_KEY est vide dans backend/.env."))
            return
        sorte = "Vertex AI (mode express)" if gemini.est_vertex() else "Google AI Studio"
        self.stdout.write(f"Clé trouvée ({len(cle)} caractères), type : {sorte}. Modèle : {gemini._modele()}")
        rep = gemini.generer_json('Réponds en JSON : {"ok": true, "message": "..."}', "Dis bonjour en une phrase, en français.")
        if rep:
            self.stdout.write(self.style.SUCCESS(f"Gemini répond (modèle {gemini._modele_resolu}) : {rep}"))
        else:
            self.stdout.write(self.style.ERROR("Gemini ne répond pas : la raison est sur la ligne [RENTILI] juste au-dessus."))
