"""API REST du module « Gestion des utilisateurs » — Sprint 1 (US01 à US06) et fonctionnalités avancées (US07 à US11)."""

from django.conf import settings
from django.contrib.auth import password_validation
from django.core.exceptions import ValidationError as DjangoValidationError
from django.utils import timezone
from rest_framework import generics, permissions, status
from rest_framework.exceptions import AuthenticationFailed
from rest_framework.throttling import AnonRateThrottle
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView

from .models import User
from . import comptes, securite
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

    def post(self, request, *args, **kwargs):
        email = str(request.data.get("email", "")).strip()
        # authentification intelligente : 5 mots de passe faux → 15 minutes de blocage (email + adresse IP)
        if securite.connexion_bloquee(email, request):
            return Response({"detail": "Trop de tentatives de connexion. Réessayez dans 15 minutes."},
                            status=status.HTTP_429_TOO_MANY_REQUESTS)
        # on garde la date de la connexion précédente avant que SimpleJWT ne mette last_login à jour
        avant = User.objects.filter(email__iexact=email).values_list("pk", "last_login").first() if email else None
        try:
            reponse = super().post(request, *args, **kwargs)
        except AuthenticationFailed:
            securite.noter_echec(email, request)
            raise
        securite.oublier_echecs(email, request)
        if reponse.status_code == 200 and avant:
            User.objects.filter(pk=avant[0]).update(visite_precedente=avant[1])
        return reponse


class LogoutView(APIView):
    """POST /api/auth/logout/ {refresh} — US02 : déconnexion réelle. Le jeton de rafraîchissement part en liste noire
    et le jeton d'accès envoyé avec la requête est révoqué : copiés avant, ils ne servent plus à rien."""

    permission_classes = [permissions.AllowAny]  # se déconnecter marche même si le jeton d'accès vient d'expirer

    def post(self, request):
        if request.auth is not None:
            securite.revoquer_acces(request.auth)
        refresh = str(request.data.get("refresh", ""))
        if refresh:
            try:
                RefreshToken(refresh).blacklist()
            except TokenError:
                pass  # déjà expiré ou déjà en liste noire : le résultat est le même
        return Response(status=status.HTTP_204_NO_CONTENT)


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
        User.objects.filter(pk=user.pk).update(visite_precedente=user.last_login, last_login=timezone.now())
        body = {**tokens_for(user), "user": PrivateUserSerializer(user, context={"request": request}).data, "cree": cree}
        return Response(body, status=status.HTTP_201_CREATED if cree else status.HTTP_200_OK)


# --- US11 : préférences -------------------------------------------------------------------------

class PreferencesView(generics.RetrieveUpdateAPIView):
    """GET / PUT / PATCH /api/users/me/preferences/"""

    serializer_class = PreferencesSerializer

    def get_object(self):
        return self.request.user


class ResumeView(APIView):
    """GET /api/users/me/resume/ — ce qui compte aujourd'hui, montré juste après la connexion
    (bandeau de bienvenue et première phrase de Zven) : demandes à traiter, messages non lus,
    prochaine location, nouveaux objets dans sa ville cette semaine."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        from datetime import timedelta

        from django.db.models import Q
        from django.utils import timezone

        from messaging.services import unread_total
        from reservations.models import Annonce, Reservation

        user = request.user
        aujourdhui = timezone.localdate()
        prochaine = (
            Reservation.objects.filter(Q(locataire=user) | Q(annonce__proprietaire=user),
                                       statut=Reservation.Statut.ACCEPTEE, date_fin__gte=aujourdhui)
            .select_related("annonce").order_by("date_debut", "pk").first()
        )
        # depuis la dernière visite : objets publiés par d'autres depuis la connexion précédente
        depuis = None
        if user.visite_precedente:
            recents = (Annonce.objects.filter(active=True, date_creation__gt=user.visite_precedente)
                       .exclude(proprietaire=user).prefetch_related("photos").order_by("-date_creation"))
            depuis = {
                "total": recents.count(),
                "objets": [{"id": a.pk, "titre": a.titre, "ville": a.ville, "prix_jour": a.prix_jour,
                            "photo": a.photos.all()[0].image.url if a.photos.all() else None} for a in recents[:4]],
            }
        ville = (user.city or "").strip()
        nouveaux = 0
        if ville:
            nouveaux = (Annonce.objects.filter(active=True, ville__iexact=ville,
                                               date_creation__gte=timezone.now() - timedelta(days=7))
                        .exclude(proprietaire=user).count())
        return Response({
            "prenom": user.first_name,
            "demandes_recues": Reservation.objects.filter(annonce__proprietaire=user, statut=Reservation.Statut.EN_ATTENTE).count(),
            "demandes_envoyees": Reservation.objects.filter(locataire=user, statut=Reservation.Statut.EN_ATTENTE).count(),
            "messages_non_lus": unread_total(user),
            "prochaine_location": None if prochaine is None else {
                "reservation_id": prochaine.pk,
                "annonce_id": prochaine.annonce_id,
                "titre": prochaine.annonce.titre,
                "date_debut": prochaine.date_debut.isoformat(),
                "date_fin": prochaine.date_fin.isoformat(),
                "dans_jours": max(0, (prochaine.date_debut - aujourdhui).days),
                "en_cours": prochaine.date_debut <= aujourdhui,
                "role": "locataire" if prochaine.locataire_id == user.pk else "proprietaire",
            },
            "ville": ville,
            "nouveaux_pres": nouveaux,
            "depuis_derniere_visite": depuis,
        })


# ---- Tableau de bord du profil : chiffres, gains par mois, profil complet, badges ----

BADGES = [
    # code, titre, description — le texte est traduit côté navigateur
    ("premiere_location", "Première location", "Votre première location, empruntée ou prêtée."),
    ("cinq_locations", "5 locations", "Cinq locations réussies, empruntées ou prêtées."),
    ("verifie", "Vérifié", "Adresse email confirmée."),
    ("proprietaire", "Propriétaire", "Au moins un objet proposé à la location."),
    ("repond_vite", "Répond vite", "Répond aux demandes en moins de 24 h."),
    ("bien_note", "Bien noté", "Une note moyenne d'au moins 4,5 sur 5."),
]


class TableauView(APIView):
    """GET /api/users/me/tableau/ — le tableau de bord de la page profil."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        from statistics import median

        from django.db.models import Avg, Count, Sum

        from GestionDesAvis.models import Avis, StatutAvis
        from reservations.models import Annonce, Reservation

        user = request.user
        reussies = [Reservation.Statut.ACCEPTEE, Reservation.Statut.TERMINEE]
        empruntees = Reservation.objects.filter(locataire=user, statut__in=reussies).count()
        pretees_qs = Reservation.objects.filter(annonce__proprietaire=user, statut__in=reussies)
        pretees = pretees_qs.count()
        gains = pretees_qs.aggregate(s=Sum("prix_total"))["s"] or 0
        annonces = Annonce.objects.filter(proprietaire=user, active=True).count()

        ids_annonces = list(Annonce.objects.filter(proprietaire=user).values_list("pk", flat=True))
        avis = Avis.objects.filter(annonce_id__in=ids_annonces, statut=StatutAvis.PUBLIE).aggregate(m=Avg("note"), n=Count("pk"))
        note = round(avis["m"], 1) if avis["m"] is not None else None

        # gains des 6 derniers mois (mois du début de la location)
        aujourdhui = timezone.localdate()
        mois = []
        a, m = aujourdhui.year, aujourdhui.month
        for _ in range(6):
            mois.append((a, m))
            a, m = (a - 1, 12) if m == 1 else (a, m - 1)
        mois.reverse()
        gains_mois = []
        for a, m in mois:
            total = pretees_qs.filter(date_debut__year=a, date_debut__month=m).aggregate(s=Sum("prix_total"))["s"] or 0
            gains_mois.append({"mois": f"{a:04d}-{m:02d}", "total": float(total)})

        # temps de réponse : entre la demande et la décision (acceptée ou refusée)
        decisions = Reservation.objects.filter(
            annonce__proprietaire=user,
            statut__in=[Reservation.Statut.ACCEPTEE, Reservation.Statut.REFUSEE, Reservation.Statut.TERMINEE],
        ).values_list("date_creation", "date_modification")
        delais = [(fin - debut).total_seconds() / 3600 for debut, fin in decisions if fin and debut]
        repond_vite = len(delais) >= 3 and median(delais) < 24

        etapes = [
            {"cle": "photo", "fait": bool(user.avatar), "libelle": "Ajouter une photo de profil"},
            {"cle": "bio", "fait": bool((user.bio or "").strip()), "libelle": "Écrire une présentation"},
            {"cle": "telephone", "fait": bool((user.phone or "").strip()), "libelle": "Ajouter un téléphone"},
            {"cle": "ville", "fait": bool((user.city or "").strip()), "libelle": "Indiquer sa ville"},
            {"cle": "email", "fait": user.email_verified, "libelle": "Confirmer son email"},
            {"cle": "preferences", "fait": bool(user.pref_categories or user.pref_ville or user.pref_budget_max),
             "libelle": "Choisir ses préférences"},
        ]
        obtenus = {
            "premiere_location": empruntees + pretees >= 1,
            "cinq_locations": empruntees + pretees >= 5,
            "verifie": user.email_verified,
            "proprietaire": annonces >= 1,
            "repond_vite": repond_vite,
            "bien_note": note is not None and avis["n"] >= 3 and note >= 4.5,
        }
        progression = {"cinq_locations": min(empruntees + pretees, 5) / 5}
        return Response({
            "empruntees": empruntees,
            "pretees": pretees,
            "gains": float(gains),
            "annonces": annonces,
            "note": note,
            "nb_avis": avis["n"],
            "gains_mois": gains_mois,
            "completion": round(100 * sum(e["fait"] for e in etapes) / len(etapes)),
            "etapes": etapes,
            "badges": [
                {"code": code, "titre": titre, "description": desc, "obtenu": obtenus[code],
                 "progression": 1.0 if obtenus[code] else progression.get(code, 0.0)}
                for code, titre, desc in BADGES
            ],
        })
