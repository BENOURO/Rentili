"""API des fonctionnalités IA : /api/ia/…"""
from rest_framework import permissions, status
from rest_framework.throttling import SimpleRateThrottle
from rest_framework.response import Response
from rest_framework.views import APIView

from reservations.serializers import AnnonceSerializer

from . import assistant, demande, description, gemini, moderation, recommandations, sentiment


class StatutView(APIView):
    """GET /api/ia/statut/ — Gemini est-il configuré ? (sinon : repli local, l'application marche quand même)"""

    permission_classes = [permissions.AllowAny]

    def get(self, request):
        return Response({
            "gemini": gemini.est_configure(),
            "modele": gemini._modele() if gemini.est_configure() else None,
            "fournisseur": "Google Gemini (offre gratuite)" if gemini.est_configure() else "Analyse locale (sans clé Gemini)",
        })


class RecommandationsView(APIView):
    """GET /api/ia/recommandations/ — US12 : « Pour vous ». Visiteur : annonces populaires et bien notées."""

    permission_classes = [permissions.AllowAny]

    def get(self, request):
        limite = min(int(request.query_params.get("limite", 6) or 6), 24)
        resultats = recommandations.recommander(request.user, limite)
        ctx = {"request": request}
        return Response({
            "personnalise": request.user.is_authenticated,
            "results": [{**AnnonceSerializer(a, context=ctx).data, "score": score, "raisons": raisons}
                        for score, a, raisons in resultats],
        })


class SentimentView(APIView):
    """POST /api/ia/sentiment/ {texte, note?} — US19 : analyse d'un texte (démonstration, aperçu avant publication)."""

    def post(self, request):
        texte = str(request.data.get("texte", ""))[:2000]
        note = request.data.get("note")
        note = int(note) if str(note).isdigit() and 1 <= int(note) <= 5 else None
        return Response(sentiment.analyser(texte, note))


class ModerationView(APIView):
    """POST /api/ia/moderation/ {texte} — US43 : aperçu de la modération avant l'envoi d'un message."""

    def post(self, request):
        a = moderation.analyser(str(request.data.get("texte", ""))[:2000])
        return Response({**a, "libelles": [moderation.LIBELLES[m] for m in a["motifs"]]})


class DescriptionView(APIView):
    """POST /api/ia/description/ {titre, categorie?, ville?} — propose une description d'annonce."""

    def post(self, request):
        titre = str(request.data.get("titre", "")).strip()[:120]
        if not titre:
            return Response({"titre": ["Indiquez d'abord le titre de l'objet."]}, status=400)
        return Response(description.proposer(titre, str(request.data.get("categorie", ""))[:60],
                                             str(request.data.get("ville", ""))[:80]))


class PrevisionDemandeView(APIView):
    """GET /api/ia/prevision-demande/ — US28 : demandes prévues par catégorie (administrateurs)."""

    permission_classes = [permissions.IsAdminUser]

    def get(self, request):
        return Response(demande.prevoir())


class AssistantThrottle(SimpleRateThrottle):
    """60 messages par heure et par visiteur (compte, sinon adresse IP) : Zven reste disponible pour tout le monde."""

    rate = "60/hour"

    def get_cache_key(self, request, view):
        ident = request.user.pk if request.user.is_authenticated else self.get_ident(request)
        return f"throttle_assistant_{ident}"


class AssistantView(APIView):
    """POST /api/ia/assistant/ {message, historique?, page?} — Zven, l'assistant qui discute avec le visiteur.

    Réponse : {reponse, annonces: [annonces trouvées], suggestions: [questions courtes], source: gemini|local}.
    """

    permission_classes = [permissions.AllowAny]
    throttle_classes = [AssistantThrottle]

    def post(self, request):
        message = str(request.data.get("message", "")).strip()
        if not message:
            return Response({"detail": "Écris un message."}, status=status.HTTP_400_BAD_REQUEST)
        historique = request.data.get("historique") or []
        if not isinstance(historique, list):
            historique = []
        r = assistant.repondre(message, historique[-8:], str(request.data.get("page", ""))[:120], request.user)
        ctx = {"request": request}
        return Response({**r, "annonces": [AnnonceSerializer(a, context=ctx).data for a in r["annonces"]]})
