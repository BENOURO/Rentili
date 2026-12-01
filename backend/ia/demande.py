"""US28 — Prévision de la demande par catégorie (et par annonce).

On compte les demandes de réservation par semaine sur les 12 dernières semaines, puis on prévoit les
4 prochaines semaines avec un lissage exponentiel double (méthode de Holt : niveau + tendance). Méthode simple,
explicable à l'oral, qui marche avec peu de données. Si Gemini est configuré, il rédige une courte lecture
des chiffres pour l'administrateur (les chiffres eux-mêmes sont toujours calculés ici).
"""
from datetime import date, timedelta

from . import gemini

SEMAINES_HISTO = 12
SEMAINES_PREVUES = 4


def holt(serie, alpha=0.5, beta=0.3, horizon=SEMAINES_PREVUES):
    if not serie:
        return [0.0] * horizon
    niveau, tendance = float(serie[0]), (float(serie[1] - serie[0]) if len(serie) > 1 else 0.0)
    for y in serie[1:]:
        ancien = niveau
        niveau = alpha * y + (1 - alpha) * (niveau + tendance)
        tendance = beta * (niveau - ancien) + (1 - beta) * tendance
    return [round(max(0.0, niveau + (h + 1) * tendance), 1) for h in range(horizon)]


def _lundi(d):
    return d - timedelta(days=d.weekday())


def _serie(reservations, debut):
    comptes = [0] * SEMAINES_HISTO
    for r in reservations:
        i = (_lundi(r.date_creation.date()) - debut).days // 7
        if 0 <= i < SEMAINES_HISTO:
            comptes[i] += 1
    return comptes


def prevoir(aujourdhui=None):
    from reservations.models import Categorie, Reservation

    aujourdhui = aujourdhui or date.today()
    debut = _lundi(aujourdhui) - timedelta(weeks=SEMAINES_HISTO - 1)
    resas = list(Reservation.objects.filter(date_creation__date__gte=debut).select_related("annonce__categorie"))
    semaines = [(debut + timedelta(weeks=i)).isoformat() for i in range(SEMAINES_HISTO)]
    futures = [(debut + timedelta(weeks=SEMAINES_HISTO + i)).isoformat() for i in range(SEMAINES_PREVUES)]

    categories = []
    for cat in list(Categorie.objects.all()) + [None]:
        cible = cat.pk if cat else None
        lot = [r for r in resas if r.annonce.categorie_id == cible]
        histo = _serie(lot, debut)
        if cat is None and not any(histo):
            continue
        prevision = holt(histo)
        recent, avant = sum(histo[-4:]), sum(histo[-8:-4])
        tendance = "hausse" if sum(prevision) > recent * 1.1 else "baisse" if sum(prevision) < recent * 0.9 else "stable"
        categories.append({
            "categorie": cat.nom if cat else "Sans catégorie",
            "historique": histo,
            "prevision": prevision,
            "total_4_dernieres": recent,
            "total_4_precedentes": avant,
            "prevu_4_prochaines": round(sum(prevision), 1),
            "tendance": tendance,
        })
    categories.sort(key=lambda c: c["prevu_4_prochaines"], reverse=True)

    total = [sum(c["historique"][i] for c in categories) for i in range(SEMAINES_HISTO)]
    resultat = {
        "semaines": semaines, "semaines_prevues": futures, "total": total, "total_prevu": holt(total),
        "categories": categories, "methode": "Lissage exponentiel double (Holt), α = 0,5, β = 0,3", "lecture": "",
    }
    if categories:
        resume = "; ".join(f"{c['categorie']}: {c['historique'][-4:]} → prévu {c['prevision']}" for c in categories[:8])
        rep = gemini.generer_json(
            "Tu es analyste pour une plateforme de location d'objets en Tunisie. À partir des demandes de réservation "
            "hebdomadaires (4 dernières semaines puis prévision des 4 suivantes) par catégorie, écris en français "
            "2 phrases utiles pour l'administrateur (où mettre l'effort, quelles catégories surveiller). Pas de "
            'chiffres inventés. Réponds en JSON : {"lecture": "..."}', resume)
        if isinstance(rep, dict) and rep.get("lecture"):
            resultat["lecture"] = str(rep["lecture"])[:500]
    return resultat
