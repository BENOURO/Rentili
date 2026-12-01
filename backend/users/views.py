"""API REST du module « Gestion des utilisateurs » — Sprint 1 (US01 à US06) et fonctionnalités avancées (US07 à US11)."""

from django.conf import settings
from django.contrib.auth import password_validation
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import generics, permissions, status
from rest_framework.throttling import AnonRateThrottle
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView

from .models import User
from . import comptes
from .serializers import (
    EmailTokenObtainSerializer, MotDePasseOublieSerializer, PreferencesSerializer, PrivateUserSerializer,
    PublicUserSerializer, RegisterSerializer, ReinitialisationSerializer,
)
from .signals import user_deleted


def tokens_for(user):
    refresh = RefreshToken.for_user(user)
    return {"refresh": str(refresh), "access": str(refresh.access_token)}


class EmailAvailabilityView(APIView):
    """US01 — GET /api/auth/email-disponible/?email=… : indique si l'adresse est libre, pour prévenir pendant la saisie."""

    permission_classes = [permissions.AllowAny]

    def get(self, request):
        email = (request.query_params.get("email") or "").strip()
        if not email:
            return Response({"detail": "Paramètre email manquant."}, status=status.HTTP_400_BAD_REQUEST)
        exists = User.objects.filter(email__iexact=email).exists()
        return Response({"email": email, "disponible": not exists})


class RegisterView(generics.CreateAPIView):
    """US01 — POST /api/auth/register/ : crée le compte (Create) et connecte directement l'utilisateur."""

    serializer_class = RegisterSerializer
    permission_classes = [permissions.AllowAny]

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        lien = comptes.envoyer_verification(user)  # US07 : email de confirmation
        body = {**tokens_for(user), "user": PrivateUserSerializer(user, context={"request": request}).data}
        if settings.DEBUG:
            body["dev_link"] = lien
        return Response(body, status=status.HTTP_201_CREATED)


class LoginView(TokenObtainPairView):
    """US02 — POST /api/auth/login/ {email, password} → {access, refresh, user}.
    La déconnexion se fait côté client : le front supprime ses jetons."""

    serializer_class = EmailTokenObtainSerializer


class MeView(generics.RetrieveUpdateDestroyAPIView):
    """Mon profil — US03 GET (Read), US04 PATCH (Update), US06 DELETE (Delete) — /api/users/me/"""

    serializer_class = PrivateUserSerializer
    parser_classes = [JSONParser, MultiPartParser, FormParser]  # multipart pour la photo de profil

    def get_object(self):
        return self.request.user

    def perform_destroy(self, user):
        user_deleted.send(sender=User, user=user)  # les autres modules réagissent (annonces, réservations)
        user.anonymize()


def active_members():
    return User.objects.filter(is_active=True, deleted_at__isnull=True, is_staff=False).order_by("-date_joined")


class MemberListView(generics.ListAPIView):
    """GET /api/users/ — liste des membres (Read), réservée aux utilisateurs connectés."""

    serializer_class = PublicUserSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return active_members()


class PublicProfileView(generics.RetrieveAPIView):
    """US05 — GET /api/users/<id>/ : profil d'un membre (Read), réservé aux utilisateurs connectés."""

    serializer_class = PublicUserSerializer
    permission_classes = [permissions.IsAuthenticated]
    queryset = active_members()



# --- US07 : vérification de l'adresse email -----------------------------------------------------

class VerifierEmailView(APIView):
    """POST /api/auth/verifier-email/ {token} — le lien reçu par email confirme l'adresse."""

    permission_classes = [permissions.AllowAny]

    def post(self, request):
        user = comptes.lire_jeton_verification(str(request.data.get("token", "")))
        if user is None:
            return Response({"detail": "Lien invalide ou expiré. Demandez un nouveau lien depuis votre profil."},
                            status=status.HTTP_400_BAD_REQUEST)
        if not user.email_verified:
            user.email_verified = True
            user.save(update_fields=["email_verified"])
            comptes.envoyer_bienvenue(user)  # une seule fois, à la première confirmation
        return Response({"detail": "Votre adresse email est confirmée.", "email": user.email})


class RenvoyerVerificationView(APIView):
    """POST /api/auth/verifier-email/renvoyer/ — renvoie le lien à l'utilisateur connecté."""

    def post(self, request):
        user = request.user
        if user.email_verified:
            return Response({"detail": "Votre adresse est déjà confirmée."})
        lien = comptes.envoyer_verification(user)
        body = {"detail": f"Un nouveau lien a été envoyé à {user.email}."}
        if settings.DEBUG:
            body["dev_link"] = lien
        return Response(body)


# --- US08 : mot de passe oublié -----------------------------------------------------------------

class ReinitialisationThrottle(AnonRateThrottle):
    rate = "10/hour"


class MotDePasseOublieView(APIView):
    """POST /api/auth/mot-de-passe-oublie/ {email} — répond toujours la même chose (on ne révèle pas si le compte existe)."""

    permission_classes = [permissions.AllowAny]
    throttle_classes = [ReinitialisationThrottle]

    def post(self, request):
        s = MotDePasseOublieSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        body = {"detail": "Si un compte existe avec cette adresse, un email vient de lui être envoyé."}
        user = User.objects.filter(email__iexact=s.validated_data["email"], is_active=True, deleted_at__isnull=True).first()
        if user is not None:
            lien = comptes.envoyer_reinitialisation(user)
            if settings.DEBUG:
                body["dev_link"] = lien
        return Response(body)


class ReinitialiserView(APIView):
    """POST /api/auth/reinitialiser/ {uid, token, password} — choisit le nouveau mot de passe (lien à usage unique)."""

    permission_classes = [permissions.AllowAny]

    def post(self, request):
        s = ReinitialisationSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        user = comptes.utilisateur_depuis_lien(s.validated_data["uid"], s.validated_data["token"])
        if user is None:
            return Response({"detail": "Ce lien n'est plus valable. Refaites une demande."}, status=status.HTTP_400_BAD_REQUEST)
        try:
            password_validation.validate_password(s.validated_data["password"], user)
        except DjangoValidationError as exc:
            return Response({"password": list(exc.messages)}, status=status.HTTP_400_BAD_REQUEST)
        user.set_password(s.validated_data["password"])
        user.email_verified = True  # le lien a été ouvert depuis la boîte mail : l'adresse est donc valide
        user.save(update_fields=["password", "email_verified"])
        return Response({"detail": "Mot de passe modifié. Vous pouvez vous connecter."})


# --- US10 : connexion avec Google ---------------------------------------------------------------

class GoogleConfigView(APIView):
    """GET /api/auth/google/config/ — le front n'affiche le bouton Google que si le serveur est configuré."""

    permission_classes = [permissions.AllowAny]

    def get(self, request):
        return Response({"client_id": settings.GOOGLE_CLIENT_ID or None})


class GoogleLoginView(APIView):
    """POST /api/auth/google/ {credential} — jeton d'identité Google vérifié, compte retrouvé ou créé, jetons RENTILI."""

    permission_classes = [permissions.AllowAny]

    def post(self, request):
        try:
            info = comptes.verifier_jeton_google(str(request.data.get("credential", "")))
            user, cree = comptes.utilisateur_google(info)
        except comptes.GoogleInvalide as err:
            return Response({"detail": str(err)}, status=status.HTTP_400_BAD_REQUEST)
        body = {**tokens_for(user), "user": PrivateUserSerializer(user, context={"request": request}).data, "cree": cree}
        return Response(body, status=status.HTTP_201_CREATED if cree else status.HTTP_200_OK)


# --- US11 : préférences -------------------------------------------------------------------------

class PreferencesView(generics.RetrieveUpdateAPIView):
    """GET / PUT / PATCH /api/users/me/preferences/"""

    serializer_class = PreferencesSerializer

    def get_object(self):
        return self.request.user
