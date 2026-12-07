from django.urls import path

from . import views

urlpatterns = [
    path("statut/", views.StatutView.as_view(), name="ia_statut"),
    path("recommandations/", views.RecommandationsView.as_view(), name="ia_recommandations"),
    path("sentiment/", views.SentimentView.as_view(), name="ia_sentiment"),
    path("moderation/", views.ModerationView.as_view(), name="ia_moderation"),
    path("description/", views.DescriptionView.as_view(), name="ia_description"),
    path("assistant/", views.AssistantView.as_view(), name="ia_assistant"),
    path("prevision-demande/", views.PrevisionDemandeView.as_view(), name="ia_prevision"),
]
