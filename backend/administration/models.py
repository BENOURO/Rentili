from django.conf import settings
from django.db import models
from django.db.models import Q


class Signalement(models.Model):
    """US33 — un membre signale un avis, une annonce, un membre ou un message. US34 — un administrateur le traite."""

    class Cible(models.TextChoices):
        AVIS = "AVIS", "Avis"
        ANNONCE = "ANNONCE", "Annonce"
        UTILISATEUR = "UTILISATEUR", "Membre"
        MESSAGE = "MESSAGE", "Message"

    class Motif(models.TextChoices):
        FAUX = "FAUX", "Faux avis ou fausse annonce"
        ARNAQUE = "ARNAQUE", "Arnaque ou fraude"
        INSULTE = "INSULTE", "Propos insultants ou harcèlement"
        INAPPROPRIE = "INAPPROPRIE", "Contenu inapproprié"
        SPAM = "SPAM", "Spam ou publicité"
        AUTRE = "AUTRE", "Autre"

    class Statut(models.TextChoices):
        OUVERT = "OUVERT", "À traiter"
        TRAITE = "TRAITE", "Traité"
        REJETE = "REJETE", "Rejeté"

    auteur = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL, related_name="signalements")
    cible_type = models.CharField(max_length=12, choices=Cible.choices)
    cible_id = models.PositiveBigIntegerField()
    motif = models.CharField(max_length=12, choices=Motif.choices)
    description = models.TextField(max_length=1000, blank=True)
    statut = models.CharField(max_length=8, choices=Statut.choices, default=Statut.OUVERT, db_index=True)
    action = models.CharField("décision", max_length=40, blank=True)
    note_admin = models.CharField(max_length=300, blank=True)
    traite_par = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    date_creation = models.DateTimeField(auto_now_add=True)
    date_traitement = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-date_creation"]
        constraints = [
            models.UniqueConstraint(fields=["auteur", "cible_type", "cible_id"], condition=Q(statut="OUVERT"),
                                    name="un_signalement_ouvert_par_cible"),
        ]

    def __str__(self):
        return f"Signalement #{self.pk} · {self.get_cible_type_display()} {self.cible_id}"
