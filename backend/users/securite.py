"""Authentification intelligente — sécurité de la connexion (complète US02, promis au Sprint 1).

1. Limitation des tentatives : 5 mots de passe faux pour un même email depuis une même adresse IP
   → la connexion est bloquée 15 minutes pour ce couple (même avec le bon mot de passe).
2. Déconnexion réelle : le jeton de rafraîchissement est mis en liste noire (base de données, simplejwt)
   et le jeton d'accès en cours est révoqué jusqu'à son expiration (cache), sur l'API comme sur le WebSocket.
"""
from django.core.cache import cache
from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework_simplejwt.exceptions import InvalidToken

ESSAIS_MAX = 5
BLOCAGE = 15 * 60  # secondes


def _ip(request):
    return request.META.get("REMOTE_ADDR", "")


def _cle_essais(email, request):
    return f"connexion:{(email or '').strip().lower()}:{_ip(request)}"


def connexion_bloquee(email, request):
    return cache.get(_cle_essais(email, request), 0) >= ESSAIS_MAX


def noter_echec(email, request):
    cle = _cle_essais(email, request)
    cache.add(cle, 0, BLOCAGE)
    try:
        cache.incr(cle)
    except ValueError:  # la clé vient d'expirer
        cache.set(cle, 1, BLOCAGE)
    cache.touch(cle, BLOCAGE)  # le blocage dure 15 min après le dernier essai raté


def oublier_echecs(email, request):
    cache.delete(_cle_essais(email, request))


# --- jetons d'accès révoqués à la déconnexion ------------------------------------------------------

def revoquer_acces(jeton_acces):
    """Le jeton d'accès (déjà validé) ne sera plus accepté jusqu'à son expiration naturelle."""
    import time

    reste = int(jeton_acces["exp"] - time.time())
    if reste > 0:
        cache.set(f"jeton-revoque:{jeton_acces['jti']}", True, reste)


def acces_revoque(jeton_acces):
    return bool(cache.get(f"jeton-revoque:{jeton_acces.get('jti')}"))


class JWTRevocable(JWTAuthentication):
    """L'authentification JWT habituelle, qui refuse en plus les jetons d'accès révoqués à la déconnexion."""

    def get_validated_token(self, raw_token):
        jeton = super().get_validated_token(raw_token)
        if acces_revoque(jeton):
            raise InvalidToken("Ce jeton a été révoqué : vous êtes déconnecté.")
        return jeton
