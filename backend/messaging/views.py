"""API REST de la messagerie (US37 à US42)."""

from django.db.models import Case, Count, Exists, IntegerField, OuterRef, Q, Subquery, Value, When
from django.shortcuts import get_object_or_404
from rest_framework import generics, status
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from rest_framework.views import APIView

from . import services
from .models import Conversation, Message
from .serializers import BodySerializer, ConversationSerializer, MessageSerializer, StartConversationSerializer

PAGE = 50
SEARCH_LIMIT = 50
INBOX_FILTERS = {"unread", "to_answer", "waiting"}  # US42


def search_term(request):
    """Terme de recherche (?q=…), nettoyé et limité à 100 caractères."""
    return request.query_params.get("q", "").strip()[:100]


def inbox_filter(request):
    """US42 : onglet demandé (?filter=unread|to_answer|waiting) ; toute autre valeur est ignorée."""
    value = request.query_params.get("filter", "")
    return value if value in INBOX_FILTERS else ""


class InboxPagination(PageNumberPagination):
    page_size = 50


def user_conversations(user):
    return Conversation.objects.filter(Q(starter=user) | Q(recipient=user)).select_related("starter", "recipient")


class ConversationListCreateView(generics.ListCreateAPIView):
    """GET /api/messaging/conversations/ — boîte de réception (US38), filtrable avec ?q=… (US41)
    et ?filter=unread|to_answer|waiting (US42), non lus en premier.
    POST — US37 : envoie un message à propos d'une annonce (crée la conversation si besoin)."""

    serializer_class = ConversationSerializer
    pagination_class = InboxPagination

    def get_queryset(self):
        user = self.request.user
        qs = user_conversations(user)
        q = search_term(self.request)
        if q:
            # Exists (sous-requête) et non un join : le Count des non lus ci-dessous ne doit pas être multiplié.
            in_messages = Message.objects.filter(conversation=OuterRef("pk"), deleted_at__isnull=True, body__icontains=q)
            qs = qs.filter(
                Q(listing_title__icontains=q)
                | Q(starter=user, recipient__first_name__icontains=q) | Q(starter=user, recipient__last_name__icontains=q)
                | Q(recipient=user, starter__first_name__icontains=q) | Q(recipient=user, starter__last_name__icontains=q)
                | Exists(in_messages)
            )
        unread = Count("messages", filter=Q(messages__read_at__isnull=True, messages__deleted_at__isnull=True) & ~Q(messages__sender_id=user.pk))
        # Auteur du dernier message (sous-requête) : sert aux onglets « À répondre » et « Sans réponse » (US42).
        last = Message.objects.filter(conversation=OuterRef("pk")).order_by("-created_at", "-pk")
        qs = qs.annotate(unread=unread, last_sender=Subquery(last.values("sender_id")[:1]))
        tab = inbox_filter(self.request)
        if tab == "unread":
            qs = qs.filter(unread__gt=0)
        elif tab == "to_answer":  # le dernier mot vient de l'autre membre : c'est à moi de répondre
            qs = qs.filter(last_sender__isnull=False).exclude(last_sender=user.pk)
        elif tab == "waiting":  # j'ai écrit en dernier : j'attends sa réponse
            qs = qs.filter(last_sender=user.pk)
        # Tri par priorité : conversations avec des messages non lus d'abord, puis les plus récentes.
        priority = Case(When(unread__gt=0, then=Value(1)), default=Value(0), output_field=IntegerField())
        return qs.annotate(priority=priority).order_by("-priority", "-updated_at", "-pk")

    def get_serializer_context(self):
        return {**super().get_serializer_context(), "q": search_term(self.request)}

    def create(self, request, *args, **kwargs):
        data = StartConversationSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        v = data.validated_data
        conversation, message = services.start_conversation(request.user, v["recipient"], v["listing_id"], v["listing_title"], v["body"])
        return Response({"conversation": ConversationSerializer(conversation, context=self.get_serializer_context()).data,
                         "message": MessageSerializer(message).data}, status=status.HTTP_201_CREATED)


class ConversationDetailView(generics.RetrieveAPIView):
    serializer_class = ConversationSerializer

    def get_queryset(self):
        return user_conversations(self.request.user)


class MessageListCreateView(APIView):
    """GET (US38) : les 50 derniers messages, ordre chronologique ; `?before=<id>` pour remonter.
    POST (US37) : envoie un message dans la conversation."""

    def get(self, request, pk):
        conversation = get_object_or_404(user_conversations(request.user), pk=pk)
        qs = conversation.messages.all()
        before = request.query_params.get("before", "")
        if before.isdigit():
            qs = qs.filter(pk__lt=int(before))
        rows = list(qs.order_by("-created_at", "-pk")[: PAGE + 1])
        return Response({"results": MessageSerializer(rows[:PAGE][::-1], many=True).data, "has_more": len(rows) > PAGE})

    def post(self, request, pk):
        conversation = get_object_or_404(user_conversations(request.user), pk=pk)
        data = BodySerializer(data=request.data)
        data.is_valid(raise_exception=True)
        message = services.send_message(conversation, request.user, data.validated_data["body"])
        return Response(MessageSerializer(message).data, status=status.HTTP_201_CREATED)


class EcritView(APIView):
    """POST /api/messaging/conversations/<id>/ecrit/ — « en train d'écrire… » : prévient l'autre participant
    en temps réel. Rien n'est enregistré ; le navigateur l'envoie au plus toutes les 3 secondes pendant la saisie."""

    def post(self, request, pk):
        conversation = get_object_or_404(user_conversations(request.user), pk=pk)
        services.signaler_ecriture(conversation, request.user)
        return Response(status=status.HTTP_204_NO_CONTENT)


class MessageSearchView(APIView):
    """GET /api/messaging/conversations/<id>/search/?q=… — US41 : messages de la conversation contenant `q`
    (les plus récents d'abord, messages supprimés exclus)."""

    def get(self, request, pk):
        conversation = get_object_or_404(user_conversations(request.user), pk=pk)
        q = search_term(request)
        if len(q) < 2:
            return Response({"count": 0, "results": []})
        qs = conversation.messages.filter(deleted_at__isnull=True, body__icontains=q).order_by("-created_at", "-pk")
        return Response({"count": qs.count(), "results": MessageSerializer(qs[:SEARCH_LIMIT], many=True).data})


class MarkReadView(APIView):
    """POST /api/messaging/conversations/<id>/read/ — T38.3."""

    def post(self, request, pk):
        conversation = get_object_or_404(user_conversations(request.user), pk=pk)
        return Response({"marked": services.mark_read(conversation, request.user)})


class MessageDetailView(APIView):
    """PATCH (US39) modifier, DELETE (US40) supprimer — réservé à l'auteur du message."""

    def _message(self, request, pk):
        qs = Message.objects.select_related("conversation").filter(Q(conversation__starter=request.user) | Q(conversation__recipient=request.user))
        return get_object_or_404(qs, pk=pk)

    def patch(self, request, pk):
        data = BodySerializer(data=request.data)
        data.is_valid(raise_exception=True)
        message = services.edit_message(self._message(request, pk), request.user, data.validated_data["body"])
        return Response(MessageSerializer(message).data)

    def delete(self, request, pk):
        services.delete_message(self._message(request, pk), request.user)
        return Response(status=status.HTTP_204_NO_CONTENT)


class UnreadCountView(APIView):
    """GET /api/messaging/unread-count/ — pastille de la barre de navigation."""

    def get(self, request):
        return Response({"count": services.unread_total(request.user)})


class SearchView(APIView):
    """GET /api/messaging/search/?q=… — US42 : recherche dans mes conversations."""

    def get(self, request):
        q = (request.query_params.get("q") or "").strip()
        if len(q) < 2:
            return Response({"results": []})
        user = request.user
        rows = [{
            "message": MessageSerializer(m).data,
            "conversation": m.conversation_id,
            "listing_title": m.conversation.listing_title,
            "other": m.conversation.other_for(user).display_name,
        } for m in services.search(user, q)]
        return Response({"results": rows})
