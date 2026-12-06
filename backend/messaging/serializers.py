from datetime import timedelta

from django.utils import timezone
from rest_framework import serializers

from users.serializers import PublicUserSerializer

from .models import Conversation, Message

STALE_AFTER = timedelta(days=2)  # US42 : « sans réponse depuis 2 jours »


class BodySerializer(serializers.Serializer):
    """Texte d'un message (envoi US37, modification US39)."""

    body = serializers.CharField(max_length=2000, error_messages={
        "blank": "Le message ne peut pas être vide.", "required": "Le message ne peut pas être vide.",
        "max_length": "Le message est limité à 2000 caractères."})


class StartConversationSerializer(BodySerializer):
    """Premier message envoyé depuis une annonce."""

    recipient = serializers.IntegerField(min_value=1)
    listing_id = serializers.IntegerField(min_value=1)
    listing_title = serializers.CharField(max_length=160, required=False, allow_blank=True, default="")


class MessageSerializer(serializers.ModelSerializer):
    is_deleted = serializers.BooleanField(read_only=True)

    class Meta:
        model = Message
        fields = ["id", "conversation", "sender", "body", "created_at", "edited_at", "read_at", "is_deleted",
                  "signale", "motifs_moderation"]
        read_only_fields = fields


class ConversationSerializer(serializers.ModelSerializer):
    other = serializers.SerializerMethodField()
    last_message = serializers.SerializerMethodField()
    unread_count = serializers.SerializerMethodField()
    match = serializers.SerializerMethodField()
    needs_reply = serializers.SerializerMethodField()
    stale = serializers.SerializerMethodField()

    class Meta:
        model = Conversation
        fields = ["id", "listing_id", "listing_title", "other", "last_message", "unread_count", "match",
                  "needs_reply", "stale", "updated_at"]

    def _last(self, obj):
        """Dernier message de la conversation, lu une seule fois par objet."""
        if not hasattr(obj, "_last_message"):
            obj._last_message = obj.messages.last()
        return obj._last_message

    def get_other(self, obj):
        return PublicUserSerializer(obj.other_for(self.context["request"].user), context=self.context).data

    def get_last_message(self, obj):
        last = self._last(obj)
        return MessageSerializer(last).data if last else None

    def get_unread_count(self, obj):
        if hasattr(obj, "unread"):
            return obj.unread
        user = self.context["request"].user
        return obj.messages.filter(read_at__isnull=True, deleted_at__isnull=True).exclude(sender=user).count()

    def get_match(self, obj):
        """US41 : dernier message qui correspond à la recherche (None hors recherche)."""
        q = self.context.get("q")
        if not q:
            return None
        found = obj.messages.filter(deleted_at__isnull=True, body__icontains=q).last()
        return MessageSerializer(found).data if found else None

    def get_needs_reply(self, obj):
        """US42 : le dernier message vient de l'autre membre, c'est à moi de répondre."""
        last = self._last(obj)
        return bool(last and last.sender_id != self.context["request"].user.pk)

    def get_stale(self, obj):
        """US42 : j'ai écrit en dernier et l'autre membre n'a pas répondu depuis STALE_AFTER."""
        last = self._last(obj)
        return bool(last and last.sender_id == self.context["request"].user.pk
                    and timezone.now() - last.created_at > STALE_AFTER)