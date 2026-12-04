"""Alertes de recherche : quand une annonce est publiée, les membres dont l'alerte correspond reçoivent un email."""
import logging

from django.conf import settings
from django.db.models import F

from users import comptes

from .models import Alerte

log = logging.getLogger(__name__)


def prevenir(annonce):
    """Envoie un email par alerte qui correspond (jamais au propriétaire). Ne bloque jamais la publication."""
    envoyes = 0
    try:
        for alerte in Alerte.objects.filter(active=True).exclude(user=annonce.proprietaire).select_related("user"):
            if not alerte.correspond(annonce) or not alerte.user.is_active or not alerte.user.email:
                continue
            prix = f"{annonce.prix_jour:g}"
            comptes._envoyer_html(
                alerte.user, f"Nouvel objet pour votre alerte : {annonce.titre}", "kirby-attentif.png",
                apercu=f"{annonce.titre} à {annonce.ville}, {prix} DT par jour.",
                titre="Votre alerte a trouvé quelque chose !",
                paragraphes=[f"« {annonce.titre} » vient d'être publié à {annonce.ville}, pour {prix} DT par jour."],
                bouton_texte="Voir l'annonce", bouton_lien=f"{settings.FRONTEND_URL}/annonces/{annonce.pk}",
                note="Vous recevez cet email parce que vous avez créé une alerte sur RENTILI. "
                     "Vous pouvez la mettre en pause ou la supprimer depuis « Mes alertes ».",
                secours=False,
            )
            Alerte.objects.filter(pk=alerte.pk).update(nb_envois=F("nb_envois") + 1)
            envoyes += 1
    except Exception as err:  # noqa: BLE001 — une alerte ne doit jamais empêcher de publier
        log.error("Alertes non envoyées pour l'annonce %s : %s", annonce.pk, err)
    return envoyes
