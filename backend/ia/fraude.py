"""US35 — Détection des avis frauduleux : un score de 0 (fiable) à 1 (très suspect) et ses raisons.

Le score combine des règles explicables (ce que l'administrateur peut vérifier) et, si la clé est configurée,
l'avis de Gemini sur le texte. Un avis à partir de SEUIL_SUSPECT n'est pas publié tout de suite : il attend
la décision d'un administrateur.
"""
from datetime import timedelta

from django.utils import timezone

from . import gemini
from .moderation import EMAIL, TEL, URL, _insultes_locales
from .texte import mots, normaliser

SEUIL_SUSPECT = 0.6

CONSIGNE = (
    "Tu détectes les faux avis sur une plateforme de location d'objets entre particuliers. Indices : texte "
    "générique ou publicitaire, sans détail concret sur l'objet ou la location, incohérent avec la note, "
    "agressif, ou qui cherche à attirer hors de la plateforme. Réponds uniquement en JSON : "
    '{"suspicion": nombre entre 0 et 1, "raison": "courte explication en français"}'
)


def evaluer(commentaire, note, auteur, sentiment=None, exclure_pk=None):
    """Renvoie {"score": float, "raisons": [str], "source": "local"|"gemini+local"}."""
    from GestionDesAvis.models import Avis  # import tardif : ia ne dépend pas des autres apps au chargement

    raisons, score = [], 0.0
    texte = commentaire or ""
    liste = mots(texte)

    if len(liste) < 4:
        score += 0.2
        raisons.append("Commentaire très court, sans détail")
    if sentiment == "NEGATIF" and int(note) >= 4 or sentiment == "POSITIF" and int(note) <= 2:
        score += 0.3
        raisons.append("La note ne correspond pas au ton du commentaire")
    lettres = [c for c in texte if c.isalpha()]
    if len(lettres) > 15 and sum(c.isupper() for c in lettres) / len(lettres) > 0.6:
        score += 0.1
        raisons.append("Texte écrit en majuscules")
    if texte.count("!") >= 5:
        score += 0.1
        raisons.append("Ponctuation excessive")
    if TEL.search(texte) or EMAIL.search(texte) or URL.search(texte):
        score += 0.35
        raisons.append("Contient des coordonnées ou un lien")
    if _insultes_locales(texte):
        score += 0.3
        raisons.append("Contient des insultes")

    autres = Avis.objects.exclude(pk=exclure_pk) if exclure_pk else Avis.objects.all()
    if texte.strip() and autres.filter(commentaire__iexact=texte.strip()).exists():
        score += 0.4
        raisons.append("Texte identique à un autre avis")
    if auteur is not None:
        recents = autres.filter(utilisateur_id=auteur.pk, dateAvis__gte=timezone.now() - timedelta(hours=24)).count()
        if recents >= 3:
            score += 0.25
            raisons.append(f"{recents} autres avis publiés par ce membre en 24 h")
        if auteur.date_joined and auteur.date_joined > timezone.now() - timedelta(days=1):
            score += 0.15
            raisons.append("Compte créé il y a moins de 24 h")

    source = "local"
    rep = gemini.generer_json(CONSIGNE, f"Note : {note}/5\nAvis : {normaliser(texte)[:1500]}")
    if isinstance(rep, dict) and "suspicion" in rep:
        try:
            s = max(0.0, min(1.0, float(rep["suspicion"])))
            source = "gemini+local"
            if s >= 0.5:
                raisons.append(f"IA : {str(rep.get('raison') or 'texte suspect')[:140]}")
            score = 0.6 * min(score, 1.0) + 0.4 * s if s >= 0.5 else min(score, 1.0) * 0.9 + 0.1 * s
        except (TypeError, ValueError):
            pass
    return {"score": round(min(score, 1.0), 2), "raisons": raisons, "source": source}
