from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from .models import Avis, StatutAvis
from .serializers import AvisSerializer
from ia import fraude, sentiment
from reservations.models import Reservation


def analyser(avis, auteur):
    """US19 + US35 — sentiment et score de fraude calculés à chaque création ou modification.
    Un avis suspect n'est pas publié : il attend la décision d'un administrateur (US34)."""
    analyse = sentiment.analyser(avis.commentaire, avis.note)
    risque = fraude.evaluer(avis.commentaire, avis.note, auteur, analyse["sentiment"], exclure_pk=avis.pk)
    avis.sentiment = analyse["sentiment"]
    avis.scoreFraude = risque["score"]
    avis.raisonsFraude = risque["raisons"]
    if avis.statut in (StatutAvis.EN_ATTENTE, StatutAvis.PUBLIE):
        avis.statut = StatutAvis.EN_ATTENTE if risque["score"] >= fraude.SEUIL_SUSPECT else StatutAvis.PUBLIE
    avis.save(update_fields=["sentiment", "scoreFraude", "raisonsFraude", "statut"])
    return avis


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def avis_eligibles(request):
    reviewed_ids = Avis.objects.filter(utilisateur_id=request.user.pk).values_list(
        "reservation_id", flat=True
    )
    eligible = Reservation.objects.filter(
        locataire=request.user,
        statut=Reservation.Statut.TERMINEE,
    ).exclude(pk__in=reviewed_ids).select_related("annonce")

    data = [
        {
            "reservation_id": reservation.pk,
            "annonce_id": reservation.annonce_id,
            "annonce_titre": reservation.annonce.titre,
        }
        for reservation in eligible
    ]
    return Response(data)


@api_view(["GET", "POST"])
@permission_classes([AllowAny])
def avis_collection(request):
    if request.method == "GET":
        return lister_avis(request)
    if not request.user or not request.user.is_authenticated:
        raise PermissionDenied("Authentification requise")
    return creer_avis(request)


@api_view(["GET", "PUT", "PATCH", "DELETE"])
@permission_classes([IsAuthenticated])
def avis_detail(request, pk):
    if request.method == "GET":
        return consulter_avis(request, pk)
    if request.method in ("PUT", "PATCH"):
        return modifier_avis(request, pk)
    return supprimer_avis(request, pk)


def avis_visibles(user):
    """Le public voit les avis publiés ; l'auteur voit aussi les siens en attente ; l'administrateur voit tout."""
    if user and user.is_authenticated and user.is_staff:
        return Avis.objects.all()
    qs = Avis.objects.filter(statut=StatutAvis.PUBLIE)
    if user and user.is_authenticated:
        qs = qs | Avis.objects.filter(utilisateur_id=user.pk, statut=StatutAvis.EN_ATTENTE)
    return qs


def lister_avis(request):
    qs = avis_visibles(request.user)
    annonce = request.query_params.get("annonce_id", "")
    if annonce.isdigit():
        qs = qs.filter(annonce_id=int(annonce))
    serializer = AvisSerializer(qs.order_by("-dateAvis"), many=True)
    return Response(serializer.data)


def creer_avis(request):
    data = request.data.copy()
    data["utilisateur_id"] = request.user.pk
    reservation_id = data.get("reservation_id")
    annonce_id = data.get("annonce_id")
    reservation = Reservation.objects.filter(
        pk=reservation_id,
        locataire=request.user,
        annonce_id=annonce_id,
        statut=Reservation.Statut.TERMINEE,
    ).first()
    if reservation is None:
        raise PermissionDenied(
            "Vous ne pouvez donner un avis que pour une réservation terminée."
        )
    if Avis.objects.filter(
        utilisateur_id=request.user.pk,
        reservation_id=reservation.pk,
    ).exists():
        raise PermissionDenied("Vous avez déjà donné un avis pour cette réservation.")
    serializer = AvisSerializer(data=data)
    if serializer.is_valid():
        avis = analyser(serializer.save(), request.user)
        return Response(AvisSerializer(avis).data, status=status.HTTP_201_CREATED)
    return Response({"errors": serializer.errors}, status=status.HTTP_400_BAD_REQUEST)


def consulter_avis(request, pk):
    avis = get_object_or_404(avis_visibles(request.user), pk=pk)
    return Response(AvisSerializer(avis).data)


def modifier_avis(request, pk):
    avis = get_object_or_404(Avis, pk=pk)
    if avis.utilisateur_id != request.user.pk:
        raise PermissionDenied("Vous ne pouvez modifier que vos propres avis")
    data = request.data.copy()
    data["utilisateur_id"] = avis.utilisateur_id
    serializer = AvisSerializer(
        avis,
        data=data,
        partial=request.method == "PATCH",
    )
    if serializer.is_valid():
        avis = analyser(serializer.save(), request.user)
        return Response(AvisSerializer(avis).data)
    return Response({"errors": serializer.errors}, status=status.HTTP_400_BAD_REQUEST)


def supprimer_avis(request, pk):
    avis = get_object_or_404(Avis, pk=pk)
    if avis.utilisateur_id != request.user.pk:
        raise PermissionDenied("Vous ne pouvez supprimer que vos propres avis")
    avis.delete()
    return Response(status=status.HTTP_204_NO_CONTENT)
