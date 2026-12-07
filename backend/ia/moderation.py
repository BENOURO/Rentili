"""US43 — Modération automatique des messages.

- Insultes / propos haineux : le message est REFUSÉ (l'expéditeur voit pourquoi).
- Numéros de téléphone, emails, liens, demandes de paiement hors plateforme : le message part, mais ces
  informations sont MASQUÉES et le message est SIGNALÉ aux administrateurs (protection contre les arnaques).
"""
import re

from . import gemini
from .lexique import CONTOURNEMENT_CONTACT, INSULTES, PAIEMENT_HORS_PLATEFORME
from .texte import mots, normaliser

TEL = re.compile(r"(?<!\d)(?:\+?216[\s.\-]?)?(?:\d[\s.\-]?){7}\d(?!\d)")
EMAIL = re.compile(r"[\w.+\-]+@[\w\-]+\.[\w.\-]+")
URL = re.compile(r"\b(?:https?://|www\.)\S+|\b[\w\-]+\.(?:com|tn|net|org|fr|io|me|ly)\b(?:/\S*)?", re.I)

CONSIGNE = (
    "Tu modères les messages privés d'une plateforme tunisienne de location d'objets (français, arabe, derja). "
    "Indique si le message contient des insultes, du harcèlement, des menaces ou des propos haineux envers "
    'l\'interlocuteur. Réponds uniquement en JSON : {"toxique": true|false, "raison": "courte explication en français"}'
)


def _insultes_locales(texte):
    return sorted({m for m in mots(texte) if m in INSULTES})


def analyser(texte, utiliser_gemini=True):
    texte = texte or ""
    insultes = _insultes_locales(texte)
    if insultes:
        return {"bloque": True, "raison": "Ce message contient des propos insultants. Restez courtois, s'il vous plaît.",
                "texte": texte, "signale": True, "motifs": ["insulte"]}
    if utiliser_gemini:
        rep = gemini.generer_json(CONSIGNE, texte)
        if isinstance(rep, dict) and rep.get("toxique") is True:
            raison = str(rep.get("raison") or "propos inappropriés")[:160]
            return {"bloque": True, "raison": f"Message refusé : {raison}", "texte": texte, "signale": True,
                    "motifs": ["insulte"]}

    motifs, propre = [], texte
    if EMAIL.search(propre):
        propre = EMAIL.sub("[email masqué]", propre)
        motifs.append("email")
    if URL.search(propre):
        propre = URL.sub("[lien masqué]", propre)
        motifs.append("lien")
    if TEL.search(propre):
        propre = TEL.sub("[numéro masqué]", propre)
        motifs.append("telephone")
    bas = normaliser(texte)
    if any(p in bas for p in PAIEMENT_HORS_PLATEFORME):
        motifs.append("paiement_hors_plateforme")
    if any(p in bas for p in CONTOURNEMENT_CONTACT):
        motifs.append("contact_externe")
    return {"bloque": False, "raison": "", "texte": propre, "signale": bool(motifs), "motifs": motifs}


LIBELLES = {
    "insulte": "Propos insultants",
    "email": "Adresse email partagée",
    "lien": "Lien externe",
    "telephone": "Numéro de téléphone partagé",
    "paiement_hors_plateforme": "Paiement hors plateforme",
    "contact_externe": "Contact hors plateforme",
}
