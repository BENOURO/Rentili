"""US07 (vérification de l'email), US08 (mot de passe oublié) et US10 (connexion Google).

En développement les emails s'affichent dans la console du serveur (EMAIL_BACKEND console) et, comme DEBUG
est activé, l'API renvoie aussi le lien (« dev_link ») pour pouvoir faire la démonstration sans boîte mail.
"""
import json
import logging
import urllib.parse
import urllib.request
from email.mime.image import MIMEImage
from pathlib import Path

from django.conf import settings
from django.contrib.auth.tokens import default_token_generator
from django.core import signing
from django.core.mail import EmailMultiAlternatives, send_mail
from django.template.loader import render_to_string
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode

from .models import User

log = logging.getLogger(__name__)
SEL_EMAIL = "rentili.verification-email"


def _envoyer(sujet, texte, destinataire):
    """Envoie un email texte simple. Si le serveur mail refuse (mauvais mot de passe, pas d'Internet…),
    l'inscription continue quand même et l'erreur est affichée dans la console du serveur."""
    try:
        send_mail(sujet, texte, None, [destinataire])
    except Exception as err:  # noqa: BLE001
        log.error("Envoi de l'email à %s impossible : %s", destinataire, err)
        print(f"[RENTILI] Envoi de l'email à {destinataire} impossible : {err}")


# --- Emails mis en page -------------------------------------------------------------------------
# Une version HTML (carte aux couleurs du site, Kirby, bouton) et une version texte pour les messageries
# qui n'affichent pas le HTML. Le logo et Kirby sont joints DANS l'email (images « cid: ») : une image
# hébergée sur localhost ne s'afficherait pas chez le destinataire, et Gmail n'affiche ni SVG ni animation.

IMAGES = Path(__file__).resolve().parent / "email_assets"
PIED = "Vous recevez cet email parce qu'un compte RENTILI a été créé avec cette adresse. Si ce n'est pas vous, ignorez-le."


def prenom(user):
    """« raslen » -> « Raslen », « jean-luc » -> « Jean-Luc »."""
    nom = (user.first_name or "").strip()
    return "-".join(p[:1].upper() + p[1:] for p in nom.split("-")) if nom else "et bienvenue"


def _image(nom_fichier, cid):
    img = MIMEImage((IMAGES / nom_fichier).read_bytes(), "png")
    img.add_header("Content-ID", f"<{cid}>")
    img.add_header("Content-Disposition", "inline", filename=nom_fichier)
    return img


def construire_email(user, sujet, kirby, **contexte):
    """Prépare l'email (sans l'envoyer) : utile aussi pour les tests et pour prévisualiser."""
    contexte = {"sujet": sujet, "prenom": prenom(user), "pied": PIED, "secours": True, **contexte}
    msg = EmailMultiAlternatives(sujet, render_to_string("emails/base.txt", contexte), None, [user.email])
    msg.attach_alternative(render_to_string("emails/base.html", contexte), "text/html")
    msg.mixed_subtype = "related"  # les images jointes sont affichées dans le corps, pas en pièces jointes
    msg.attach(_image("logo.png", "logo"))
    msg.attach(_image(kirby, "kirby"))
    return msg


def _envoyer_html(user, sujet, kirby, **contexte):
    try:
        construire_email(user, sujet, kirby, **contexte).send()
    except Exception as err:  # noqa: BLE001
        log.error("Envoi de l'email à %s impossible : %s", user.email, err)
        print(f"[RENTILI] Envoi de l'email à {user.email} impossible : {err}")


VALIDITE_EMAIL = 60 * 60 * 24 * 3  # 3 jours


# --- US07 ---------------------------------------------------------------------------------------

def jeton_verification(user):
    return signing.dumps({"id": user.pk, "email": user.email}, salt=SEL_EMAIL)


def lire_jeton_verification(jeton):
    """Renvoie l'utilisateur, ou None si le jeton est faux, expiré ou ne correspond plus à son email."""
    try:
        data = signing.loads(jeton, salt=SEL_EMAIL, max_age=VALIDITE_EMAIL)
    except signing.BadSignature:  # inclut SignatureExpired
        return None
    return User.objects.filter(pk=data.get("id"), email=data.get("email"), is_active=True).first()


def envoyer_verification(user):
    lien = f"{settings.FRONTEND_URL}/verifier-email/{jeton_verification(user)}"
    _envoyer_html(
        user, "Confirmez votre adresse email sur RENTILI", "kirby-salut.png",
        apercu="Plus qu'un clic pour activer votre compte RENTILI.",
        titre="Plus qu'un clic !",
        paragraphes=[
            "Merci de rejoindre RENTILI. Confirmez votre adresse email pour activer votre compte : "
            "vous pourrez ensuite réserver des objets, publier vos annonces et écrire aux autres membres.",
        ],
        bouton_texte="Confirmer mon adresse", bouton_lien=lien,
        note="Ce lien expire dans 3 jours.",
    )
    return lien


# --- US08 ---------------------------------------------------------------------------------------

def envoyer_reinitialisation(user):
    uid = urlsafe_base64_encode(force_bytes(user.pk))
    lien = f"{settings.FRONTEND_URL}/reinitialiser/{uid}/{default_token_generator.make_token(user)}"
    _envoyer_html(
        user, "Réinitialisez votre mot de passe RENTILI", "kirby-attentif.png",
        apercu="Choisissez un nouveau mot de passe pour votre compte RENTILI.",
        titre="Nouveau mot de passe",
        paragraphes=[
            "Vous avez demandé à changer le mot de passe de votre compte RENTILI. "
            "Cliquez sur le bouton ci-dessous pour en choisir un nouveau.",
            "Si vous n'avez rien demandé, ignorez cet email : votre mot de passe actuel reste valable.",
        ],
        bouton_texte="Choisir un nouveau mot de passe", bouton_lien=lien,
        note="Ce lien ne fonctionne qu'une seule fois.",
        pied="Vous recevez cet email parce qu'une réinitialisation du mot de passe a été demandée pour cette adresse.",
    )
    return lien


def envoyer_bienvenue(user):
    """Envoyé une fois l'adresse confirmée (ou à la création d'un compte Google)."""
    _envoyer_html(
        user, "Bienvenue sur RENTILI !", "kirby-fete.png",
        apercu="Votre compte est prêt : voici par où commencer.",
        titre="Bienvenue sur RENTILI !",
        paragraphes=["Votre compte est prêt. Voici par où commencer :"],
        liste=[
            ("Louer", "trouvez l'objet qu'il vous faut près de chez vous, au prix par jour affiché."),
            ("Proposer", "publiez une annonce pour ce qui dort dans vos placards."),
            ("Échanger", "posez vos questions aux propriétaires par la messagerie."),
        ],
        bouton_texte="Découvrir les objets", bouton_lien=f"{settings.FRONTEND_URL}/annonces",
        secours=False,  # simple lien vers le site : pas besoin du lien de secours
    )


def utilisateur_depuis_lien(uid, jeton):
    try:
        user = User.objects.get(pk=force_str(urlsafe_base64_decode(uid)), is_active=True)
    except (User.DoesNotExist, ValueError, TypeError, OverflowError):
        return None
    return user if default_token_generator.check_token(user, jeton) else None


# --- US10 ---------------------------------------------------------------------------------------

class GoogleInvalide(Exception):
    pass


def verifier_jeton_google(credential):
    """Vérifie le jeton d'identité renvoyé par le bouton « Se connecter avec Google » auprès de Google."""
    if not settings.GOOGLE_CLIENT_ID:
        raise GoogleInvalide("La connexion Google n'est pas configurée sur ce serveur.")
    url = "https://oauth2.googleapis.com/tokeninfo?" + urllib.parse.urlencode({"id_token": credential})
    try:
        with urllib.request.urlopen(url, timeout=8) as rep:
            info = json.loads(rep.read().decode())
    except Exception as err:  # noqa: BLE001
        raise GoogleInvalide("Jeton Google refusé.") from err
    if info.get("aud") != settings.GOOGLE_CLIENT_ID:
        raise GoogleInvalide("Ce jeton Google n'est pas destiné à RENTILI.")
    if str(info.get("email_verified")).lower() != "true" or not info.get("email"):
        raise GoogleInvalide("L'adresse Google n'est pas vérifiée.")
    return info


def utilisateur_google(info):
    """Retrouve le compte (par identifiant Google, sinon par email) ou le crée. Renvoie (user, cree)."""
    email = info["email"].strip().lower()
    user = User.objects.filter(google_sub=info["sub"]).first() or User.objects.filter(email__iexact=email).first()
    if user is not None:
        if not user.is_active:
            raise GoogleInvalide("Ce compte est désactivé.")
        champs = []
        if not user.google_sub:
            user.google_sub = info["sub"]
            champs.append("google_sub")
        if not user.email_verified:
            user.email_verified = True
            champs.append("email_verified")
        if champs:
            user.save(update_fields=champs)
        return user, False
    user = User.objects.create_user(
        email, None, first_name=info.get("given_name") or email.split("@")[0],
        last_name=info.get("family_name") or "", google_sub=info["sub"], email_verified=True,
    )
    envoyer_bienvenue(user)  # pas de lien de confirmation pour un compte Google : directement la bienvenue
    return user, True
