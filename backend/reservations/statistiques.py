"""US20 — Statistiques des annonces : vues, demandes, taux de réservation, revenus, satisfaction (sentiment)."""
from decimal import Decimal

from django.db.models import Avg, Count, Q, Sum

from .models import Reservation

S = Reservation.Statut
CONFIRMEES = [S.ACCEPTEE, S.TERMINEE]


def _taux(a, b):
    return round(100 * a / b, 1) if b else None


def pour_annonce(annonce):
    from GestionDesAvis.models import Avis
    from ia.demande import _lundi, _serie, holt, SEMAINES_HISTO
    from ia.sentiment import resume
    from datetime import date, timedelta

    resas = annonce.reservations.all()
    par_statut = {s: resas.filter(statut=s).count() for s in S.values}
    demandes = resas.count()
    confirmees = par_statut[S.ACCEPTEE] + par_statut[S.TERMINEE]
    revenus = resas.filter(statut__in=CONFIRMEES).aggregate(t=Sum("prix_total"))["t"] or Decimal("0")
    jours = sum(Reservation.nombre_jours(r.date_debut, r.date_fin) for r in resas.filter(statut__in=CONFIRMEES))
    avis = Avis.objects.filter(annonce_id=annonce.pk, statut="PUBLIE")
    moyenne = avis.aggregate(m=Avg("note"))["m"]
    debut = _lundi(date.today()) - timedelta(weeks=SEMAINES_HISTO - 1)
    histo = _serie(list(resas.filter(date_creation__date__gte=debut)), debut)
    return {
        "annonce": {"id": annonce.pk, "titre": annonce.titre,
                    "categorie": annonce.categorie.nom if annonce.categorie else None},
        "vues": annonce.vues,
        "demandes": demandes,
        "par_statut": par_statut,
        "taux_conversion": _taux(demandes, annonce.vues),      # vues → demandes
        "taux_reservation": _taux(confirmees, demandes),       # demandes → acceptées ou terminées
        "taux_refus": _taux(par_statut[S.REFUSEE], demandes),
        "jours_loues": jours,
        "revenus": f"{revenus:.2f}",
        "note_moyenne": round(moyenne, 1) if moyenne else None,
        "sentiment": resume(avis),
        "demandes_par_semaine": histo,
        "demandes_prevues": holt(histo),
    }


def pour_proprietaire(annonces):
    qs = annonces.annotate(
        demandes=Count("reservations"),
        confirmees=Count("reservations", filter=Q(reservations__statut__in=CONFIRMEES)),
        revenus=Sum("reservations__prix_total", filter=Q(reservations__statut__in=CONFIRMEES)),
    ).select_related("categorie")
    lignes = [{
        "id": a.pk, "titre": a.titre, "categorie": a.categorie.nom if a.categorie else None, "vues": a.vues,
        "demandes": a.demandes, "confirmees": a.confirmees, "taux_reservation": _taux(a.confirmees, a.demandes),
        "revenus": f"{a.revenus or Decimal(0):.2f}",
    } for a in qs]
    return {
        "annonces": lignes,
        "total": {
            "vues": sum(l["vues"] for l in lignes),
            "demandes": sum(l["demandes"] for l in lignes),
            "confirmees": sum(l["confirmees"] for l in lignes),
            "revenus": f"{sum(Decimal(l['revenus']) for l in lignes):.2f}",
        },
    }
