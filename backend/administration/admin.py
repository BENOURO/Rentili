from django.contrib import admin

from .models import Signalement


@admin.register(Signalement)
class SignalementAdmin(admin.ModelAdmin):
    list_display = ("id", "cible_type", "cible_id", "motif", "statut", "auteur", "date_creation")
    list_filter = ("statut", "cible_type", "motif")
