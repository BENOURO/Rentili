"""US12 — Recommandations personnalisées (« Pour vous »).

Filtrage par contenu, expliquable : chaque annonce reçoit un score selon
  - les catégories préférées du membre (US11) et celles qu'il a déjà louées,
  - la ville choisie dans ses préférences (sinon sa ville de profil),
  - son budget maximum par jour,
  - la satisfaction des autres locataires (sentiment des avis, US19) et la popularité (vues, réservations).
Les annonces du membre et celles qu'il a déjà demandées pour les jours à venir sont exclues. Chaque résultat indique ses raisons.
"""
from collections import Counter
from datetime import date

from django.db.models import Count, Q


def _sentiment_par_annonce(ids):
    from GestionDesAvis.models import Avis

    lignes = Avis.objects.filter(annonce_id__in=ids, statut="PUBLIE").values("annonce_id", "sentiment", "note")
    stats = {}
    for l in lignes:
        s = stats.setdefault(l["annonce_id"], {"n": 0, "pos": 0, "notes": 0})
        s["n"] += 1
        s["pos"] += l["sentiment"] == "POSITIF"
        s["notes"] += l["note"]
    return stats


def recommander(user, limite=6):
    from reservations.models import Annonce, Reservation

    prefs = set(user.pref_categories or []) if user and user.is_authenticated else set()
    historique = Counter()
    deja = set()
    ville = ""
    budget = None
    qs = Annonce.objects.filter(active=True).select_related("categorie", "proprietaire").prefetch_related("photos")
    if user and user.is_authenticated:
        ville = (user.pref_ville or user.city or "").strip().lower()
        budget = user.pref_budget_max
        for r in Reservation.objects.filter(locataire=user).select_related("annonce__categorie"):
            if r.statut in ("EN_ATTENTE", "ACCEPTEE") and r.date_fin >= date.today():
                deja.add(r.annonce_id)  # déjà demandé ou réservé : inutile de le proposer
            if r.annonce.categorie:
                historique[r.annonce.categorie.nom] += 1
        qs = qs.exclude(proprietaire=user).exclude(pk__in=deja)

    qs = qs.annotate(nb_resa=Count("reservations", filter=Q(reservations__statut__in=["ACCEPTEE", "TERMINEE"])))
    annonces = list(qs[:300])
    avis = _sentiment_par_annonce([a.pk for a in annonces])
    max_vues = max([a.vues for a in annonces] + [1])
    max_resa = max([a.nb_resa for a in annonces] + [1])

    resultats = []
    for a in annonces:
        score, raisons = 0.0, []
        cat = a.categorie.nom if a.categorie else None
        if cat and cat in prefs:
            score += 3
            raisons.append(f"Catégorie que vous aimez : {cat}")
        elif cat and historique[cat]:
            score += 2
            raisons.append(f"Vous avez déjà loué en {cat}")
        if ville and a.ville and a.ville.strip().lower() == ville:
            score += 2
            raisons.append(f"Près de chez vous : {a.ville}")
        if budget is not None:
            if a.prix_jour <= budget:
                score += 1
                raisons.append("Dans votre budget")
            else:
                score -= 2
        s = avis.get(a.pk)
        if s and s["n"]:
            score += 1.5 * s["pos"] / s["n"] + 0.3 * (s["notes"] / s["n"] - 3)
            if s["pos"] / s["n"] >= 0.6:
                raisons.append(f"{round(100 * s['pos'] / s['n'])} % d'avis positifs")
        score += 0.8 * a.vues / max_vues + 1.2 * a.nb_resa / max_resa
        if a.nb_resa and not raisons:
            raisons.append("Souvent réservé")
        if not raisons:
            raisons.append("Nouveauté sur RENTILI")
        resultats.append((round(score, 2), a, raisons[:3]))

    resultats.sort(key=lambda t: (t[0], t[1].date_creation), reverse=True)
    return resultats[:limite]
