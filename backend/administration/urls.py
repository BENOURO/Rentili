from django.urls import path

from . import views

urlpatterns = [
    path("tableau-de-bord/", views.TableauDeBordView.as_view(), name="admin_dashboard"),
    path("utilisateurs/", views.AdminUserListView.as_view(), name="admin_users"),
    path("utilisateurs/<int:pk>/", views.AdminUserDetailView.as_view(), name="admin_user"),
    path("signalements/", views.SignalementListCreateView.as_view(), name="signalements"),
    path("signalements/<int:pk>/traiter/", views.TraiterSignalementView.as_view(), name="signalement_traiter"),
    path("signalements/<int:pk>/rejeter/", views.RejeterSignalementView.as_view(), name="signalement_rejeter"),
    path("avis-suspects/", views.AvisSuspectsView.as_view(), name="avis_suspects"),
    path("avis/<int:pk>/moderer/", views.ModererAvisView.as_view(), name="avis_moderer"),
    path("messages-signales/", views.MessagesSignalesView.as_view(), name="messages_signales"),
    path("statistiques-annonces/", views.StatistiquesAnnoncesView.as_view(), name="admin_stats_annonces"),
]
