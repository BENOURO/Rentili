"""Authentification intelligente : limitation des tentatives de connexion et déconnexion réelle (liste noire)."""
from rest_framework.test import APIClient

from users.models import User

MDP = "pass-12345"


def connexion(c, email="secu@test.tn", mdp=MDP, ip="10.0.0.1"):
    return c.post("/api/auth/login/", {"email": email, "password": mdp}, format="json", REMOTE_ADDR=ip)


def test_cinq_echecs_bloquent_la_connexion_15_minutes(db):
    User.objects.create_user("secu@test.tn", MDP)
    c = APIClient()
    for _ in range(5):
        assert connexion(c, mdp="mauvais").status_code == 401
    r = connexion(c)  # même le bon mot de passe est refusé pendant le blocage
    assert r.status_code == 429
    assert "15 minutes" in r.data["detail"]


def test_le_blocage_ne_vise_que_cet_email_et_cette_adresse_ip(db):
    User.objects.create_user("secu@test.tn", MDP)
    User.objects.create_user("autre@test.tn", MDP)
    c = APIClient()
    for _ in range(5):
        connexion(c, mdp="mauvais")
    assert connexion(c, email="autre@test.tn").status_code == 200   # autre compte : pas bloqué
    assert connexion(c, ip="10.0.0.2").status_code == 200           # le vrai propriétaire, ailleurs : pas bloqué


def test_une_connexion_reussie_remet_le_compteur_a_zero(db):
    User.objects.create_user("secu@test.tn", MDP)
    c = APIClient()
    for _ in range(4):
        connexion(c, mdp="mauvais")
    assert connexion(c).status_code == 200
    for _ in range(4):
        connexion(c, mdp="mauvais")
    assert connexion(c).status_code == 200  # 4 + 4 échecs, mais séparés par une réussite


def test_deconnexion_revoque_les_deux_jetons(db):
    User.objects.create_user("secu@test.tn", MDP)
    c = APIClient()
    jetons = connexion(c).data
    c.credentials(HTTP_AUTHORIZATION=f"Bearer {jetons['access']}")
    assert c.get("/api/users/me/").status_code == 200
    assert c.post("/api/auth/logout/", {"refresh": jetons["refresh"]}, format="json").status_code == 204
    # jeton d'accès copié avant la déconnexion : refusé
    assert c.get("/api/users/me/").status_code == 401
    # jeton de rafraîchissement : en liste noire, il ne donne plus de nouveau jeton
    assert APIClient().post("/api/auth/refresh/", {"refresh": jetons["refresh"]}, format="json").status_code == 401


def test_deconnexion_ne_touche_pas_les_autres_appareils(db):
    User.objects.create_user("secu@test.tn", MDP)
    pc, telephone = APIClient(), APIClient()
    j_pc, j_tel = connexion(pc).data, connexion(telephone).data
    pc.credentials(HTTP_AUTHORIZATION=f"Bearer {j_pc['access']}")
    pc.post("/api/auth/logout/", {"refresh": j_pc["refresh"]}, format="json")
    telephone.credentials(HTTP_AUTHORIZATION=f"Bearer {j_tel['access']}")
    assert telephone.get("/api/users/me/").status_code == 200


def test_deconnexion_avec_un_jeton_invalide_ne_plante_pas(db):
    assert APIClient().post("/api/auth/logout/", {"refresh": "n'importe quoi"}, format="json").status_code == 204


def test_le_websocket_refuse_un_jeton_revoque(db):
    from asgiref.sync import async_to_sync
    from rest_framework_simplejwt.tokens import AccessToken

    from messaging.middleware import get_user
    from users.securite import revoquer_acces

    user = User.objects.create_user("secu@test.tn", MDP)
    jeton = AccessToken.for_user(user)
    assert async_to_sync(get_user)(str(jeton)).pk == user.pk
    revoquer_acces(jeton)
    assert async_to_sync(get_user)(str(jeton)).is_anonymous
