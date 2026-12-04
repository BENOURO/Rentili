from django.urls import path

from . import views

urlpatterns = [
    path("", views.ReservationListCreateView.as_view(), name="reservation_list"),
    path("<int:pk>/", views.ReservationDetailView.as_view(), name="reservation_detail"),
    path("<int:pk>/accepter/", views.AccepterView.as_view(), name="reservation_accepter"),
    path("<int:pk>/refuser/", views.RefuserView.as_view(), name="reservation_refuser"),
    path("<int:pk>/annuler/", views.AnnulerView.as_view(), name="reservation_annuler"),
    path("<int:pk>/terminer/", views.TerminerView.as_view(), name="reservation_terminer"),
    path("<int:pk>/photos-etat/", views.PhotoEtatListCreateView.as_view(), name="photos_etat"),
    path("photos-etat/<int:pk>/", views.PhotoEtatDetailView.as_view(), name="photo_etat_detail"),
    # Favoris et alertes
    path("favoris/", views.FavoriListView.as_view(), name="favori_list"),
    path("favoris/ids/", views.FavoriIdsView.as_view(), name="favori_ids"),
    path("alertes/", views.AlerteListCreateView.as_view(), name="alerte_list"),
    path("alertes/<int:pk>/", views.AlerteDetailView.as_view(), name="alerte_detail"),
    # Gestion des annonces
    path("annonces/categories/", views.CategorieListView.as_view(), name="categorie_list"),
    path("annonces/", views.AnnonceListCreateView.as_view(), name="annonce_list"),
    path("annonces/apercu/", views.ApercuCatalogueView.as_view(), name="apercu_catalogue"),
    path("annonces/statistiques/", views.MesStatistiquesView.as_view(), name="mes_statistiques"),
    path("annonces/<int:pk>/", views.AnnonceDetailView.as_view(), name="annonce_detail"),
    path("annonces/<int:pk>/favori/", views.FavoriBasculeView.as_view(), name="favori_bascule"),
    path("annonces/<int:pk>/statistiques/", views.AnnonceStatistiquesView.as_view(), name="annonce_statistiques"),
    path("annonces/<int:pk>/indisponibilites/", views.IndisponibiliteListCreateView.as_view(), name="indispo_list"),
    path("annonces/<int:pk>/indisponibilites/<int:indispo_pk>/", views.IndisponibiliteDetailView.as_view(),
         name="indispo_detail"),
]
