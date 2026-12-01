"""Espace administrateur (US09, US34, US35, US36) et signalements (US33)."""
from datetime import timedelta
from decimal import Decimal

from django.db import transaction
from django.db.models import Avg, Count, Q, Sum
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics, permissions, status
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from GestionDesAvis.models import Avis, StatutAvis
from GestionDesAvis.serializers import AvisSerializer
from ia import gemini
from ia.moderation import LIBELLES
from ia.sentiment import resume
from messaging import services as messagerie
from messaging.models import Message
from reservations.models import Annonce, Categorie, Reservation
from reservations.statistiques import pour_annonce
from users.models import User
from users.signals import user_deleted

from .models import Signalement
from .serializers import AdminUserSerializer, DecisionSerializer, SignalementCreateSerializer, SignalementSerializer

C, St = Signalement.Cible, Signalement.Statut
R = Reservation.Statut


# --- US33 : signaler -----------------------------------------------------------------------------

class SignalementListCreateView(generics.ListCreateAPIView):
    """POST : tout membre connecté signale un contenu. GET : administrateurs (?statut=OUVERT|TRAITE|REJETE)."""

    def get_serializer_class(self):
        return SignalementCreateSerializer if self.request.method == "POST" else SignalementSerializer

    def get_permissions(self):
        return [permissions.IsAdminUser()] if self.request.method == "GET" else [permissions.IsAuthenticated()]

    def get_queryset(self):
        qs = Signalement.objects.select_related("auteur")
        statut = self.request.query_params.get("statut")
        if statut:
            qs = qs.filter(statut=statut)
        return qs

    def create(self, request, *args, **kwargs):
        s = self.get_serializer(data=request.data)
        s.is_valid(raise_exception=True)
        s.save()
        return Response({**s.data, "detail": "Merci : votre signalement a été transmis à l'équipe RENTILI."},
                        status=status.HTTP_201_CREATED)


def desactiver(user):
    """Bannir un compte : connexion impossible, annonces retirées, réservations à venir annulées."""
    if user.is_superuser:
        raise ValidationError({"detail": "Un super-administrateur ne peut pas être désactivé ici."})
    user_deleted.send(sender=User, user=user)  # mêmes effets que la suppression, sans effacer les données
    user.is_active = False
    user.save(update_fields=["is_active"])


class TraiterSignalementView(APIView):
    """POST /api/administration/signalements/<id>/traiter/ {action, note} — US34."""

    permission_classes = [permissions.IsAdminUser]

    @transaction.atomic
    def post(self, request, pk):
        sig = get_object_or_404(Signalement.objects.select_for_update(), pk=pk)
        if sig.statut != St.OUVERT:
            raise ValidationError({"detail": "Ce signalement a déjà été traité."})
        d = DecisionSerializer(data=request.data)
        d.is_valid(raise_exception=True)
        action = d.validated_data["action"]
        if action == "masquer" and sig.cible_type == C.AVIS:
            Avis.objects.filter(pk=sig.cible_id).update(statut=StatutAvis.MASQUE)
        elif action == "masquer" and sig.cible_type == C.MESSAGE:
            m = Message.objects.filter(pk=sig.cible_id).select_related("conversation").first()
            if m:
                messagerie.delete_message(m, m.sender)
        elif action == "retirer" and sig.cible_type == C.ANNONCE:
            annonce = get_object_or_404(Annonce, pk=sig.cible_id)
            annonce.active = False
            annonce.save(update_fields=["active", "date_modification"])
            annonce.reservations.filter(Q(statut=R.EN_ATTENTE) | Q(statut=R.ACCEPTEE, date_debut__gt=timezone.localdate())) \
                .update(statut=R.ANNULEE, annulee_par=request.user)
        elif action == "desactiver":
            cible = {C.UTILISATEUR: lambda: User.objects.get(pk=sig.cible_id),
                     C.ANNONCE: lambda: Annonce.objects.get(pk=sig.cible_id).proprietaire,
                     C.MESSAGE: lambda: Message.objects.get(pk=sig.cible_id).sender,
                     C.AVIS: lambda: User.objects.get(pk=Avis.objects.get(pk=sig.cible_id).utilisateur_id)}[sig.cible_type]
            desactiver(cible())
        elif action != "aucune":
            raise ValidationError({"action": ["Cette décision ne s'applique pas à ce type de contenu."]})
        # tous les signalements ouverts sur le même contenu sont clos par la même décision
        Signalement.objects.filter(cible_type=sig.cible_type, cible_id=sig.cible_id, statut=St.OUVERT).update(
            statut=St.TRAITE, action=action, note_admin=d.validated_data["note"], traite_par=request.user,
            date_traitement=timezone.now())
        sig.refresh_from_db()
        return Response(SignalementSerializer(sig).data)


class RejeterSignalementView(APIView):
    """POST /api/administration/signalements/<id>/rejeter/ {note} — le contenu est conforme."""

    permission_classes = [permissions.IsAdminUser]

    def post(self, request, pk):
        sig = get_object_or_404(Signalement, pk=pk, statut=St.OUVERT)
        sig.statut, sig.action = St.REJETE, "aucune"
        sig.note_admin = str(request.data.get("note", ""))[:300]
        sig.traite_par, sig.date_traitement = request.user, timezone.now()
        sig.save()
        return Response(SignalementSerializer(sig).data)


# --- US09 : gestion des comptes -----------------------------------------------------------------

class AdminUserListView(generics.ListAPIView):
    """GET /api/administration/utilisateurs/?q=…&statut=actifs|desactives|non_verifies|admins"""

    permission_classes = [permissions.IsAdminUser]
    serializer_class = AdminUserSerializer

    def get_queryset(self):
        qs = User.objects.filter(deleted_at__isnull=True).annotate(
            nb_annonces=Count("annonces", distinct=True),
            nb_reservations=Count("reservations", distinct=True),
        )
        q = (self.request.query_params.get("q") or "").strip()
        if q:
            qs = qs.filter(Q(email__icontains=q) | Q(first_name__icontains=q) | Q(last_name__icontains=q) | Q(city__icontains=q))
        filtre = self.request.query_params.get("statut")
        if filtre == "actifs":
            qs = qs.filter(is_active=True)
        elif filtre == "desactives":
            qs = qs.filter(is_active=False)
        elif filtre == "non_verifies":
            qs = qs.filter(email_verified=False)
        elif filtre == "admins":
            qs = qs.filter(is_staff=True)
        return qs.order_by("-date_joined")

    def list(self, request, *args, **kwargs):
        page = self.paginate_queryset(self.get_queryset())
        sig = dict(Signalement.objects.filter(cible_type=C.UTILISATEUR).values_list("cible_id").annotate(n=Count("id")))
        for u in page:
            u.nb_signalements = sig.get(u.pk, 0)
        return self.get_paginated_response(self.get_serializer(page, many=True).data)


class AdminUserDetailView(APIView):
    """PATCH /api/administration/utilisateurs/<id>/ {is_active?, is_staff?} — activer, désactiver, changer le rôle."""

    permission_classes = [permissions.IsAdminUser]

    @transaction.atomic
    def patch(self, request, pk):
        user = get_object_or_404(User, pk=pk, deleted_at__isnull=True)
        if user.pk == request.user.pk:
            raise ValidationError({"detail": "Vous ne pouvez pas modifier votre propre compte ici."})
        if "is_active" in request.data:
            actif = bool(request.data["is_active"]) and str(request.data["is_active"]).lower() != "false"
            if not actif and user.is_active:
                desactiver(user)
            elif actif and not user.is_active:
                user.is_active = True
                user.save(update_fields=["is_active"])
        if "is_staff" in request.data:
            if user.is_superuser:
                raise ValidationError({"detail": "Le rôle d'un super-administrateur ne se change pas ici."})
            user.is_staff = bool(request.data["is_staff"]) and str(request.data["is_staff"]).lower() != "false"
            user.save(update_fields=["is_staff"])
        user = User.objects.annotate(nb_annonces=Count("annonces", distinct=True),
                                     nb_reservations=Count("reservations", distinct=True)).get(pk=user.pk)
        user.nb_signalements = Signalement.objects.filter(cible_type=C.UTILISATEUR, cible_id=user.pk).count()
        return Response(AdminUserSerializer(user).data)


# --- US35 : avis suspects -----------------------------------------------------------------------

class AvisSuspectsView(APIView):
    """GET /api/administration/avis-suspects/ — avis en attente de modération ou au score de fraude élevé."""

    permission_classes = [permissions.IsAdminUser]

    def get(self, request):
        qs = Avis.objects.filter(Q(statut=StatutAvis.EN_ATTENTE) | Q(scoreFraude__gte=0.3)).exclude(
            statut=StatutAvis.SUPPRIME).order_by("-scoreFraude", "-dateAvis")[:100]
        return Response([{**AvisSerializer(a).data, "raisons": a.raisonsFraude} for a in qs])


class ModererAvisView(APIView):
    """POST /api/administration/avis/<id>/moderer/ {decision: publier|masquer|supprimer}"""

    permission_classes = [permissions.IsAdminUser]
    DECISIONS = {"publier": StatutAvis.PUBLIE, "masquer": StatutAvis.MASQUE, "supprimer": StatutAvis.SUPPRIME}

    def post(self, request, pk):
        decision = request.data.get("decision")
        if decision not in self.DECISIONS:
            raise ValidationError({"decision": ["Choisissez publier, masquer ou supprimer."]})
        avis = get_object_or_404(Avis, pk=pk)
        avis.statut = self.DECISIONS[decision]
        avis.save(update_fields=["statut"])
        return Response({**AvisSerializer(avis).data, "raisons": avis.raisonsFraude})


class MessagesSignalesView(APIView):
    """GET /api/administration/messages-signales/ — US43 : messages où la modération a masqué ou repéré quelque chose."""

    permission_classes = [permissions.IsAdminUser]

    def get(self, request):
        qs = Message.objects.filter(signale=True).select_related("sender", "conversation").order_by("-created_at")[:100]
        return Response([{
            "id": m.id, "texte": m.body or "(message supprimé)", "expediteur": m.sender.display_name,
            "expediteur_id": m.sender_id, "annonce": m.conversation.listing_title, "date": m.created_at,
            "motifs": [LIBELLES.get(x, x) for x in m.motifs_moderation], "supprime": m.is_deleted,
        } for m in qs])


# --- US36 : tableau de bord / US20 : statistiques des annonces ----------------------------------

def _par_semaine(dates, semaines=8):
    debut = timezone.localdate() - timedelta(weeks=semaines - 1, days=timezone.localdate().weekday())
    comptes = [0] * semaines
    for d in dates:
        i = (d - debut).days // 7
        if 0 <= i < semaines:
            comptes[i] += 1
    return {"semaines": [(debut + timedelta(weeks=i)).isoformat() for i in range(semaines)], "valeurs": comptes}


class TableauDeBordView(APIView):
    """GET /api/administration/tableau-de-bord/"""

    permission_classes = [permissions.IsAdminUser]

    def get(self, request):
        il_y_a_7j = timezone.now() - timedelta(days=7)
        membres = User.objects.filter(deleted_at__isnull=True, is_staff=False)
        resas = Reservation.objects.all()
        avis = Avis.objects.exclude(statut=StatutAvis.SUPPRIME)
        confirmees = resas.filter(statut__in=[R.ACCEPTEE, R.TERMINEE])
        categories = Categorie.objects.annotate(
            nb_annonces=Count("annonces", filter=Q(annonces__active=True), distinct=True),
            nb_reservations=Count("annonces__reservations", distinct=True),
        ).order_by("-nb_reservations", "nom")
        return Response({
            "ia": {"gemini": gemini.est_configure()},
            "membres": {
                "total": membres.count(),
                "actifs": membres.filter(is_active=True).count(),
                "desactives": membres.filter(is_active=False).count(),
                "nouveaux_7j": membres.filter(date_joined__gte=il_y_a_7j).count(),
                "email_non_verifie": membres.filter(is_active=True, email_verified=False).count(),
                "inscriptions": _par_semaine([d.date() for d in membres.values_list("date_joined", flat=True)]),
            },
            "annonces": {"actives": Annonce.objects.filter(active=True).count(),
                         "vues": Annonce.objects.aggregate(v=Sum("vues"))["v"] or 0},
            "reservations": {
                "total": resas.count(),
                "par_statut": {s: resas.filter(statut=s).count() for s in R.values},
                "revenus": f"{confirmees.aggregate(t=Sum('prix_total'))['t'] or Decimal(0):.2f}",
                "demandes": _par_semaine([d.date() for d in resas.values_list("date_creation", flat=True)]),
            },
            "avis": {
                **resume(avis.filter(statut=StatutAvis.PUBLIE)),
                "note_moyenne": round(avis.aggregate(m=Avg("note"))["m"] or 0, 1),
                "en_attente": avis.filter(statut=StatutAvis.EN_ATTENTE).count(),
                "masques": avis.filter(statut=StatutAvis.MASQUE).count(),
                "suspects": avis.filter(scoreFraude__gte=0.6).count(),
            },
            "moderation": {
                "signalements_ouverts": Signalement.objects.filter(statut=St.OUVERT).count(),
                "messages_signales": Message.objects.filter(signale=True).count(),
            },
            "categories": [{"nom": c.nom, "annonces": c.nb_annonces, "reservations": c.nb_reservations} for c in categories],
        })


class StatistiquesAnnoncesView(APIView):
    """GET /api/administration/statistiques-annonces/ — US20 : performance de chaque annonce et sentiment par catégorie."""

    permission_classes = [permissions.IsAdminUser]

    def get(self, request):
        annonces = Annonce.objects.filter(active=True).select_related("categorie")
        lignes = sorted((pour_annonce(a) for a in annonces), key=lambda l: l["demandes"], reverse=True)
        par_categorie = []
        for cat in Categorie.objects.all():
            ids = list(Annonce.objects.filter(categorie=cat).values_list("pk", flat=True))
            par_categorie.append({"categorie": cat.nom,
                                  **resume(Avis.objects.filter(annonce_id__in=ids, statut=StatutAvis.PUBLIE))})
        return Response({"annonces": lignes, "sentiment_par_categorie": par_categorie})
