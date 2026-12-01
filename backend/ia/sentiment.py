"""US19 — Analyse de sentiment des avis (Gemini, sinon lexique local)."""
from . import gemini
from .lexique import NEGATIFS, NEGATIONS, POSITIFS
from .texte import mots

CONSIGNE = (
    "Tu analyses des avis laissés sur une plateforme tunisienne de location d'objets entre particuliers. "
    "Les avis peuvent être en français, en arabe ou en derja tunisienne. Réponds uniquement en JSON : "
    '{"sentiment": "POSITIF" | "NEUTRE" | "NEGATIF", "score": nombre entre -1 et 1, '
    '"aspects": liste de 0 à 3 mots courts (ex: "propreté", "ponctualité", "état de l\'objet")}'
)


def analyse_locale(texte, note=None):
    liste = mots(texte)
    score = 0
    for i, m in enumerate(liste):
        nie = any(x in NEGATIONS for x in liste[max(0, i - 2):i])
        if m in POSITIFS:
            score += -1 if nie else 1
        elif m in NEGATIFS and m not in NEGATIONS:
            score += 1 if nie else -1
    valeur = max(-1.0, min(1.0, score / 3))
    if note is not None and score == 0:  # texte sans mot porteur d'opinion : la note décide
        valeur = (int(note) - 3) / 2
    sentiment = "POSITIF" if valeur > 0.15 else "NEGATIF" if valeur < -0.15 else "NEUTRE"
    return {"sentiment": sentiment, "score": round(valeur, 2), "aspects": [], "source": "local"}


def analyser(texte, note=None):
    rep = gemini.generer_json(CONSIGNE, f"Note donnée : {note}/5\nAvis : {texte}" if note else texte)
    if isinstance(rep, dict) and rep.get("sentiment") in ("POSITIF", "NEUTRE", "NEGATIF"):
        try:
            score = max(-1.0, min(1.0, float(rep.get("score", 0))))
        except (TypeError, ValueError):
            score = 0.0
        aspects = [str(a)[:30] for a in rep.get("aspects", []) if a][:3]
        return {"sentiment": rep["sentiment"], "score": round(score, 2), "aspects": aspects, "source": "gemini"}
    return analyse_locale(texte, note)


def resume(avis_qs):
    """Répartition des sentiments d'un ensemble d'avis (pour une annonce, une catégorie…)."""
    total = avis_qs.count()
    parts = {s: avis_qs.filter(sentiment=s).count() for s in ("POSITIF", "NEUTRE", "NEGATIF")}
    return {
        "total": total,
        **{s.lower(): n for s, n in parts.items()},
        "pourcentage_positif": round(100 * parts["POSITIF"] / total) if total else None,
    }
