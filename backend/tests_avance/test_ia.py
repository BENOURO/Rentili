"""US12, US19, US28, US35, US43 — fonctionnalités IA (repli local : les tests n'appellent jamais Gemini)."""
from decimal import Decimal
from unittest import mock

from rest_framework.test import APIClient

from GestionDesAvis.models import Avis
from ia import demande, fraude, gemini, moderation, sentiment
from messaging.models import Message
from reservations.models import Annonce, Categorie

from .conftest import client_pour


# --- US19 : sentiment --------------------------------------------------------------------------

def test_sentiment_local():
    assert sentiment.analyse_locale("Objet propre, propriétaire très sympa, je recommande", 5)["sentiment"] == "POSITIF"
    assert sentiment.analyse_locale("Perceuse cassée et propriétaire en retard, très déçu", 1)["sentiment"] == "NEGATIF"
    assert sentiment.analyse_locale("Pas mauvais du tout", 4)["sentiment"] == "POSITIF"  # négation


def test_avis_analyse_a_la_creation(terminee, locataire):
    r = client_pour(locataire).post("/api/avis/", {
        "reservation_id": terminee.pk, "annonce_id": terminee.annonce_id, "note": 5,
        "commentaire": "Perceuse en parfait état, propriétaire ponctuel et sympa. Je recommande !"}, format="json")
    assert r.status_code == 201
    assert r.data["sentiment"] == "POSITIF" and r.data["statut"] == "PUBLIE"
    assert r.data["scoreFraude"] < fraude.SEUIL_SUSPECT


def test_resume_de_l_annonce(terminee, locataire):
    client_pour(locataire).post("/api/avis/", {"reservation_id": terminee.pk, "annonce_id": terminee.annonce_id,
                                               "note": 5, "commentaire": "Très bien, objet propre et efficace."}, format="json")
    r = APIClient().get(f"/api/reservations/annonces/{terminee.annonce_id}/")
    assert r.data["avis_resume"]["positif"] == 1 and r.data["avis_resume"]["note_moyenne"] == 5


# --- US35 : fraude -----------------------------------------------------------------------------

def test_avis_suspect_mis_en_attente_et_cache_au_public(terminee, locataire):
    r = client_pour(locataire).post("/api/avis/", {
        "reservation_id": terminee.pk, "annonce_id": terminee.annonce_id, "note": 5,
        "commentaire": "Nul, cassé, arnaque. Appelez-moi au 22 333 444 !!!!!"}, format="json")
    assert r.data["statut"] == "EN_ATTENTE" and r.data["scoreFraude"] >= fraude.SEUIL_SUSPECT
    avis = Avis.objects.get(pk=r.data["idAvis"])
    assert "La note ne correspond pas au ton du commentaire" in avis.raisonsFraude
    assert APIClient().get("/api/avis/").data == []                 # invisible pour le public
    assert len(client_pour(locataire).get("/api/avis/").data) == 1  # visible pour son auteur


def test_texte_duplique(terminee, locataire):
    Avis.objects.create(note=4, commentaire="Très bon objet, je recommande vivement à tous.", utilisateur_id=999,
                        annonce_id=terminee.annonce_id, reservation_id=999, statut="PUBLIE")
    res = fraude.evaluer("Très bon objet, je recommande vivement à tous.", 4, locataire, "POSITIF")
    assert "Texte identique à un autre avis" in res["raisons"]


# --- US43 : modération des messages ------------------------------------------------------------

def test_moderation_locale():
    assert moderation.analyser("espèce de connard", False)["bloque"]
    a = moderation.analyser("Écris-moi sur WhatsApp au +216 22 333 444 ou ali@mail.com, virement d'avance", False)
    assert not a["bloque"] and a["signale"]
    assert "22 333 444" not in a["texte"] and "ali@mail.com" not in a["texte"]
    assert {"telephone", "email", "paiement_hors_plateforme", "contact_externe"} <= set(a["motifs"])
    assert moderation.analyser("Bonjour, l'objet est-il disponible samedi ?", False)["motifs"] == []


def test_message_insultant_refuse(proprio, locataire, annonce):
    r = client_pour(locataire).post("/api/messaging/conversations/", {
        "recipient": proprio.pk, "listing_id": annonce.pk, "body": "t'es un idiot"}, format="json")
    assert r.status_code == 400 and r.data["moderation"] == "refuse"
    assert not Message.objects.exists()


def test_message_coordonnees_masquees_et_signale(proprio, locataire, annonce):
    r = client_pour(locataire).post("/api/messaging/conversations/", {
        "recipient": proprio.pk, "listing_id": annonce.pk, "body": "Appelle-moi au 98 765 432"}, format="json")
    assert r.status_code == 201
    m = Message.objects.get()
    assert m.signale and "98 765 432" not in m.body and "[numéro masqué]" in m.body


def test_recherche_dans_les_messages(proprio, locataire, annonce):
    c = client_pour(locataire)
    c.post("/api/messaging/conversations/", {"recipient": proprio.pk, "listing_id": annonce.pk,
                                             "listing_title": annonce.titre, "body": "La perceuse a une batterie ?"}, format="json")
    r = c.get("/api/messaging/search/?q=batterie")
    assert len(r.data["results"]) == 1 and r.data["results"][0]["listing_title"] == "Perceuse Bosch"
    assert client_pour(proprio).get("/api/messaging/search/?q=batterie").data["results"]  # l'autre participant aussi


# --- US12 : recommandations --------------------------------------------------------------------

def test_recommandations_suivent_les_preferences(locataire, proprio, annonce):
    jardin = Categorie.objects.create(nom="Jardin")
    tondeuse = Annonce.objects.create(proprietaire=proprio, titre="Tondeuse", categorie=jardin, ville="Sfax",
                                      prix_jour=Decimal("20"))
    locataire.pref_categories, locataire.pref_budget_max = ["Jardin"], Decimal("25")
    locataire.save()
    r = client_pour(locataire).get("/api/ia/recommandations/")
    assert r.data["personnalise"] and r.data["results"][0]["id"] == tondeuse.pk
    assert any("Jardin" in x for x in r.data["results"][0]["raisons"])


def test_recommandations_excluent_mes_annonces(proprio, annonce):
    r = client_pour(proprio).get("/api/ia/recommandations/")
    assert annonce.pk not in [a["id"] for a in r.data["results"]]


# --- US28 : prévision de la demande ------------------------------------------------------------

def test_holt_suit_la_tendance():
    assert demande.holt([1, 2, 3, 4, 5, 6])[0] > 6
    assert demande.holt([0] * 12) == [0, 0, 0, 0]


def test_prevision_reservee_aux_administrateurs(locataire, admin, terminee):
    assert client_pour(locataire).get("/api/ia/prevision-demande/").status_code == 403
    r = client_pour(admin).get("/api/ia/prevision-demande/")
    assert r.status_code == 200 and r.data["categories"][0]["categorie"] == "Bricolage"
    assert len(r.data["categories"][0]["prevision"]) == 4


# --- Gemini : utilisé quand la clé est là, repli local sinon --------------------------------

def test_gemini_utilise_si_configure(settings):
    settings.GEMINI_API_KEY = "cle-de-test"
    rep = {"candidates": [{"content": {"parts": [{"text": '{"sentiment": "NEGATIF", "score": -0.8, "aspects": ["retard"]}'}]}}]}
    with mock.patch.object(gemini, "_appel", return_value=rep) as appel:
        a = sentiment.analyser("Ma7labech, ja fi retard barcha", 2)
    assert a == {"sentiment": "NEGATIF", "score": -0.8, "aspects": ["retard"], "source": "gemini"}
    assert appel.call_args.args[0] == "POST"


def test_gemini_en_panne_repli_local(settings):
    settings.GEMINI_API_KEY = "cle-de-test"
    with mock.patch.object(gemini, "_appel", side_effect=OSError("réseau coupé")):
        assert sentiment.analyser("Super objet, parfait", 5)["source"] == "local"


def test_description_proposee(locataire):
    r = client_pour(locataire).post("/api/ia/description/", {"titre": "Tente 4 places", "ville": "Bizerte"}, format="json")
    assert r.status_code == 200 and "Tente 4 places" in r.data["description"]
