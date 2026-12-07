"""US20, US27, US33, US34, US36, US09 — calendrier, statistiques, signalements et espace administrateur."""
from rest_framework.test import APIClient

from administration.models import Signalement
from GestionDesAvis.models import Avis
from reservations.models import Reservation

from .conftest import J, client_pour


# --- US27 : calendrier -------------------------------------------------------------------------

def test_bloquer_une_periode_empeche_la_reservation(proprio, locataire, annonce):
    r = client_pour(proprio).post(f"/api/reservations/annonces/{annonce.pk}/indisponibilites/",
                                  {"date_debut": J(5), "date_fin": J(8), "motif": "Vacances"}, format="json")
    assert r.status_code == 201
    d = client_pour(locataire).post("/api/reservations/", {"annonce_id": annonce.pk, "date_debut": J(7), "date_fin": J(9)},
                                    format="json")
    assert d.status_code == 400
    assert APIClient().get(f"/api/reservations/annonces/{annonce.pk}/").data["periodes_bloquees"][0]["motif"] == "Vacances"
    libres = APIClient().get(f"/api/reservations/annonces/?date_debut={J(6)}&date_fin={J(6)}").data["results"]
    assert annonce.pk not in [a["id"] for a in libres]


def test_seul_le_proprietaire_bloque_et_debloque(proprio, locataire, annonce):
    assert client_pour(locataire).post(f"/api/reservations/annonces/{annonce.pk}/indisponibilites/",
                                       {"date_debut": J(5), "date_fin": J(8)}, format="json").status_code == 403
    i = client_pour(proprio).post(f"/api/reservations/annonces/{annonce.pk}/indisponibilites/",
                                  {"date_debut": J(5), "date_fin": J(8)}, format="json").data["id"]
    assert client_pour(proprio).delete(f"/api/reservations/annonces/{annonce.pk}/indisponibilites/{i}/").status_code == 204


def test_bloquer_refuse_les_demandes_en_attente(proprio, locataire, annonce):
    client_pour(locataire).post("/api/reservations/", {"annonce_id": annonce.pk, "date_debut": J(5), "date_fin": J(6)},
                                format="json")
    client_pour(proprio).post(f"/api/reservations/annonces/{annonce.pk}/indisponibilites/",
                              {"date_debut": J(4), "date_fin": J(10)}, format="json")
    assert Reservation.objects.get().statut == Reservation.Statut.REFUSEE


# --- US20 : statistiques -----------------------------------------------------------------------

def test_vues_et_statistiques(proprio, locataire, annonce, terminee):
    APIClient().get(f"/api/reservations/annonces/{annonce.pk}/")
    client_pour(proprio).get(f"/api/reservations/annonces/{annonce.pk}/")  # le propriétaire ne compte pas
    r = client_pour(proprio).get(f"/api/reservations/annonces/{annonce.pk}/statistiques/")
    assert r.data["vues"] == 1 and r.data["demandes"] == 1 and r.data["taux_reservation"] == 100.0
    assert r.data["revenus"] == "45.00"
    assert client_pour(locataire).get(f"/api/reservations/annonces/{annonce.pk}/statistiques/").status_code == 403
    assert client_pour(proprio).get("/api/reservations/annonces/statistiques/").data["total"]["confirmees"] == 1


# --- US33 / US34 : signalements ----------------------------------------------------------------

def test_signaler_puis_masquer_un_avis(locataire, proprio, admin, terminee):
    avis = Avis.objects.create(note=1, commentaire="Propriétaire malhonnête", utilisateur_id=locataire.pk,
                               annonce_id=terminee.annonce_id, reservation_id=terminee.pk, statut="PUBLIE")
    r = client_pour(proprio).post("/api/administration/signalements/",
                                  {"cible_type": "AVIS", "cible_id": avis.pk, "motif": "FAUX"}, format="json")
    assert r.status_code == 201
    doublon = client_pour(proprio).post("/api/administration/signalements/",
                                        {"cible_type": "AVIS", "cible_id": avis.pk, "motif": "FAUX"}, format="json")
    assert doublon.status_code == 400
    assert client_pour(proprio).get("/api/administration/signalements/").status_code == 403
    sig = client_pour(admin).get("/api/administration/signalements/?statut=OUVERT").data["results"][0]
    assert sig["cible"]["texte"] == "Propriétaire malhonnête"
    t = client_pour(admin).post(f"/api/administration/signalements/{sig['id']}/traiter/", {"action": "masquer"}, format="json")
    assert t.data["statut"] == "TRAITE"
    assert Avis.objects.get(pk=avis.pk).statut == "MASQUE"
    assert APIClient().get("/api/avis/").data == []


def test_on_ne_signale_pas_son_propre_contenu(proprio, annonce):
    r = client_pour(proprio).post("/api/administration/signalements/",
                                  {"cible_type": "ANNONCE", "cible_id": annonce.pk, "motif": "ARNAQUE"}, format="json")
    assert r.status_code == 400


def test_retirer_une_annonce_signalee(locataire, admin, annonce):
    client_pour(locataire).post("/api/administration/signalements/",
                                {"cible_type": "ANNONCE", "cible_id": annonce.pk, "motif": "ARNAQUE"}, format="json")
    sig = Signalement.objects.get()
    client_pour(admin).post(f"/api/administration/signalements/{sig.pk}/traiter/", {"action": "retirer"}, format="json")
    annonce.refresh_from_db()
    assert not annonce.active


def test_rejeter_un_signalement(locataire, admin, proprio):
    client_pour(locataire).post("/api/administration/signalements/",
                                {"cible_type": "UTILISATEUR", "cible_id": proprio.pk, "motif": "AUTRE"}, format="json")
    sig = Signalement.objects.get()
    r = client_pour(admin).post(f"/api/administration/signalements/{sig.pk}/rejeter/", {"note": "RAS"}, format="json")
    assert r.data["statut"] == "REJETE"
    proprio.refresh_from_db()
    assert proprio.is_active


# --- US09 : comptes ----------------------------------------------------------------------------

def test_admin_desactive_puis_reactive_un_compte(admin, locataire, proprio, annonce):
    c = client_pour(admin)
    assert c.get("/api/administration/utilisateurs/?q=nour").data["results"][0]["id"] == proprio.pk
    r = c.patch(f"/api/administration/utilisateurs/{proprio.pk}/", {"is_active": False}, format="json")
    assert r.data["is_active"] is False
    annonce.refresh_from_db()
    assert not annonce.active  # ses annonces sont retirées
    login = APIClient().post("/api/auth/login/", {"email": "proprio@test.tn", "password": "pass-12345"}, format="json")
    assert login.status_code == 401
    c.patch(f"/api/administration/utilisateurs/{proprio.pk}/", {"is_active": True}, format="json")
    assert APIClient().post("/api/auth/login/", {"email": "proprio@test.tn", "password": "pass-12345"},
                            format="json").status_code == 200


def test_admin_ne_se_modifie_pas_lui_meme(admin):
    assert client_pour(admin).patch(f"/api/administration/utilisateurs/{admin.pk}/", {"is_active": False},
                                    format="json").status_code == 400


def test_espace_admin_interdit_aux_membres(locataire):
    for url in ("tableau-de-bord/", "utilisateurs/", "avis-suspects/", "messages-signales/", "statistiques-annonces/"):
        assert client_pour(locataire).get(f"/api/administration/{url}").status_code == 403


# --- US36 : tableau de bord / US35 : avis suspects ---------------------------------------------

def test_tableau_de_bord(admin, terminee):
    r = client_pour(admin).get("/api/administration/tableau-de-bord/")
    assert r.status_code == 200
    assert r.data["reservations"]["par_statut"]["TERMINEE"] == 1
    assert r.data["membres"]["total"] == 2
    assert r.data["categories"][0]["nom"] == "Bricolage"


def test_moderer_un_avis_suspect(admin, locataire, terminee):
    avis = Avis.objects.create(note=5, commentaire="Nul", utilisateur_id=locataire.pk, annonce_id=terminee.annonce_id,
                               reservation_id=terminee.pk, statut="EN_ATTENTE", scoreFraude=0.7, raisonsFraude=["x"])
    c = client_pour(admin)
    assert c.get("/api/administration/avis-suspects/").data[0]["raisons"] == ["x"]
    r = c.post(f"/api/administration/avis/{avis.pk}/moderer/", {"decision": "publier"}, format="json")
    assert r.data["statut"] == "PUBLIE"
