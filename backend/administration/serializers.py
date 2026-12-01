from rest_framework import serializers

from GestionDesAvis.models import Avis
from messaging.models import Message
from reservations.models import Annonce
from users.models import User

from .models import Signalement


class SignalementCreateSerializer(serializers.ModelSerializer):
    """US33 — un membre signale un contenu."""

    class Meta:
        model = Signalement
        fields = ["id", "cible_type", "cible_id", "motif", "description"]

    def validate(self, data):
        user = self.context["request"].user
        t, pk = data["cible_type"], data["cible_id"]
        C = Signalement.Cible
        if t == C.AVIS:
            avis = Avis.objects.filter(pk=pk).first()
            if avis is None:
                raise serializers.ValidationError({"cible_id": ["Cet avis n'existe pas."]})
            if avis.utilisateur_id == user.pk:
                raise serializers.ValidationError({"cible_id": ["Vous ne pouvez pas signaler votre propre avis."]})
        elif t == C.ANNONCE:
            annonce = Annonce.objects.filter(pk=pk).first()
            if annonce is None:
                raise serializers.ValidationError({"cible_id": ["Cette annonce n'existe pas."]})
            if annonce.proprietaire_id == user.pk:
                raise serializers.ValidationError({"cible_id": ["Vous ne pouvez pas signaler votre propre annonce."]})
        elif t == C.UTILISATEUR:
            if pk == user.pk:
                raise serializers.ValidationError({"cible_id": ["Vous ne pouvez pas vous signaler vous-même."]})
            if not User.objects.filter(pk=pk, deleted_at__isnull=True).exists():
                raise serializers.ValidationError({"cible_id": ["Ce membre n'existe pas."]})
        elif t == C.MESSAGE:
            m = Message.objects.select_related("conversation").filter(pk=pk).first()
            if m is None or not m.conversation.has_participant(user) or m.sender_id == user.pk:
                raise serializers.ValidationError({"cible_id": ["Vous ne pouvez signaler qu'un message reçu."]})
        if Signalement.objects.filter(auteur=user, cible_type=t, cible_id=pk, statut=Signalement.Statut.OUVERT).exists():
            raise serializers.ValidationError({"non_field_errors": ["Vous avez déjà signalé ce contenu : il est en cours d'examen."]})
        return data

    def create(self, data):
        return Signalement.objects.create(auteur=self.context["request"].user, **data)


class SignalementSerializer(serializers.ModelSerializer):
    auteur = serializers.SerializerMethodField()
    cible = serializers.SerializerMethodField()
    motif_label = serializers.CharField(source="get_motif_display", read_only=True)
    cible_label = serializers.CharField(source="get_cible_type_display", read_only=True)
    statut_label = serializers.CharField(source="get_statut_display", read_only=True)
    nb_signalements = serializers.SerializerMethodField()

    class Meta:
        model = Signalement
        fields = ["id", "cible_type", "cible_label", "cible_id", "cible", "motif", "motif_label", "description",
                  "statut", "statut_label", "action", "note_admin", "auteur", "nb_signalements",
                  "date_creation", "date_traitement"]

    def get_auteur(self, s):
        return {"id": s.auteur_id, "nom": s.auteur.display_name} if s.auteur else None

    def get_nb_signalements(self, s):
        return Signalement.objects.filter(cible_type=s.cible_type, cible_id=s.cible_id).count()

    def get_cible(self, s):
        """Aperçu du contenu signalé, pour décider sans quitter la page."""
        C = Signalement.Cible
        if s.cible_type == C.AVIS:
            a = Avis.objects.filter(pk=s.cible_id).first()
            return a and {"texte": a.commentaire, "note": a.note, "statut": a.statut, "score_fraude": a.scoreFraude,
                          "lien": "/avis"}
        if s.cible_type == C.ANNONCE:
            a = Annonce.objects.filter(pk=s.cible_id).select_related("proprietaire").first()
            return a and {"texte": a.titre, "proprietaire": a.proprietaire.display_name, "active": a.active,
                          "lien": f"/annonces/{a.pk}"}
        if s.cible_type == C.UTILISATEUR:
            u = User.objects.filter(pk=s.cible_id).first()
            return u and {"texte": u.display_name, "email": u.email, "active": u.is_active, "lien": f"/membres/{u.pk}"}
        m = Message.objects.filter(pk=s.cible_id).select_related("sender").first()
        return m and {"texte": m.body or "(message supprimé)", "expediteur": m.sender.display_name,
                      "supprime": m.is_deleted}


class DecisionSerializer(serializers.Serializer):
    action = serializers.ChoiceField(choices=["masquer", "retirer", "desactiver", "aucune"], default="aucune")
    note = serializers.CharField(max_length=300, required=False, allow_blank=True, default="")


class AdminUserSerializer(serializers.ModelSerializer):
    display_name = serializers.CharField(read_only=True)
    initials = serializers.CharField(read_only=True)
    nb_annonces = serializers.IntegerField(read_only=True)
    nb_reservations = serializers.IntegerField(read_only=True)
    nb_signalements = serializers.IntegerField(read_only=True)

    class Meta:
        model = User
        fields = ["id", "email", "first_name", "last_name", "display_name", "initials", "city", "date_joined",
                  "last_login", "is_active", "is_staff", "email_verified", "deleted_at",
                  "nb_annonces", "nb_reservations", "nb_signalements"]
        read_only_fields = [f for f in fields if f not in ("is_active", "is_staff")]
