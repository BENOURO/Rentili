"""Réserver en discutant avec Zven : « Je veux la sono samedi » → Zven trouve l'objet, lit les dates,
vérifie qu'il est libre et prépare la demande. L'utilisateur n'a plus qu'à confirmer dans le chat
(la vraie demande passe ensuite par POST /api/reservations/, avec toutes les vérifications habituelles).

Tout est local et déterministe : ça marche aussi sans Gemini."""
import re
import unicodedata
from datetime import date, timedelta

from reservations.models import Reservation
from reservations.serializers import DUREE_MAX


def normaliser(texte):
    t = unicodedata.normalize("NFD", str(texte).lower())
    return "".join(c for c in t if unicodedata.category(c) != "Mn")

MOIS = {
    "janvier": 1, "fevrier": 2, "mars": 3, "avril": 4, "mai": 5, "juin": 6, "juillet": 7, "aout": 8,
    "septembre": 9, "octobre": 10, "novembre": 11, "decembre": 12,
    "january": 1, "february": 2, "march": 3, "april": 4, "may": 5, "june": 6, "july": 7, "august": 8,
    "september": 9, "october": 10, "november": 11, "december": 12,
    "janv": 1, "fev": 2, "avr": 4, "juil": 7, "sept": 9, "oct": 10, "nov": 11, "dec": 12,
    "jan": 1, "feb": 2, "mar": 3, "apr": 4, "jun": 6, "jul": 7, "aug": 8, "sep": 9,
}
JOURS = {
    "lundi": 0, "mardi": 1, "mercredi": 2, "jeudi": 3, "vendredi": 4, "samedi": 5, "dimanche": 6,
    "monday": 0, "tuesday": 1, "wednesday": 2, "thursday": 3, "friday": 4, "saturday": 5, "sunday": 6,
}
NOMS_JOURS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"]
NOMS_MOIS = ["", "janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août",
             "septembre", "octobre", "novembre", "décembre"]
EN_JOURS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
EN_MOIS = ["", "January", "February", "March", "April", "May", "June", "July", "August",
           "September", "October", "November", "December"]

_M = "|".join(sorted(MOIS, key=len, reverse=True))
_J = "|".join(JOURS)
# un « point de date » : jour + mois écrit, mois écrit + jour (anglais), jj/mm(/aaaa), jour de semaine, mots relatifs
POINT = re.compile(
    rf"(?P<jm>\b(?P<j1>\d{{1,2}})(?:er|st|nd|rd|th)?\s+(?P<m1>{_M})\b(?:\s+(?P<a1>\d{{4}}))?)"
    rf"|(?P<mj>\b(?P<m2>{_M})\s+(?P<j2>\d{{1,2}})(?:st|nd|rd|th)?\b(?:,?\s+(?P<a2>\d{{4}}))?)"
    rf"|(?P<num>\b(?P<j3>\d{{1,2}})[/.-](?P<m3>\d{{1,2}})(?:[/.-](?P<a3>\d{{2,4}}))?\b)"
    rf"|(?P<sem>\b(?P<jour>{_J})\b(?:\s+(?P<proch>prochain|next))?)"
    rf"|(?P<rel>\b(?:apres demain|aujourd ?hui|today|demain|tomorrow|day after tomorrow)\b)"
)
INTENTION = re.compile(
    r"\b(reserver|reserve|reservation|reserv|louer|loue|location|book|booking|rent|veux|voudrais|voudrai|"
    r"aimerais|besoin|prendre|emprunter|want|would like|need|borrow|dispo|disponible|available)\b"
)


def _annee(jour, mois, annee, aujourdhui):
    if annee:
        a = int(annee)
        return a + 2000 if a < 100 else a
    try:
        d = date(aujourdhui.year, mois, jour)
    except ValueError:
        return aujourdhui.year
    return aujourdhui.year + 1 if d < aujourdhui else aujourdhui.year


def _point(m, aujourdhui, apres=None):
    """Transforme un point de date trouvé en vraie date. `apres` : date de début, pour lire une fin (« au 7 »)."""
    try:
        if m.group("jm") or m.group("mj"):
            j = int(m.group("j1") or m.group("j2"))
            mo = MOIS[m.group("m1") or m.group("m2")]
            return date(_annee(j, mo, m.group("a1") or m.group("a2"), aujourdhui), mo, j)
        if m.group("num"):
            j, mo = int(m.group("j3")), int(m.group("m3"))
            return date(_annee(j, mo, m.group("a3"), aujourdhui), mo, j)
    except ValueError:
        return None
    if m.group("sem"):
        base = apres or aujourdhui
        cible = JOURS[m.group("jour")]
        ecart = (cible - base.weekday()) % 7
        if apres and ecart == 0:
            ecart = 7
        if m.group("proch") and not apres and ecart == 0:
            ecart = 7
        return base + timedelta(days=ecart)
    rel = m.group("rel")
    if rel:
        if "apres" in rel or "day after" in rel:
            return aujourdhui + timedelta(days=2)
        if rel.startswith(("demain", "tomorrow")):
            return aujourdhui + timedelta(days=1)
        return aujourdhui
    return None


def extraire_dates(message, aujourdhui=None):
    """(début, fin) lus dans le message, ou None. Comprend le français et l'anglais :
    « samedi », « demain », « ce week-end », « du 5 au 7 décembre », « 12/12 », « samedi et dimanche »,
    « pour 3 jours », « next friday », « from Dec 5 to Dec 8 »…"""
    aujourdhui = aujourdhui or date.today()
    n = normaliser(message).replace("-", " ").replace("’", "'").replace("'", " ")
    n = re.sub(r"\s+", " ", n)

    if re.search(r"\b(ce|le|this|the|cette fin de semaine)?\s*(week ?end|weekend)\b", n):
        samedi = aujourdhui + timedelta(days=(5 - aujourdhui.weekday()) % 7)
        if aujourdhui.weekday() == 6:  # dimanche : le week-end en cours se termine aujourd'hui
            return aujourdhui, aujourdhui
        if re.search(r"\b(prochain|next)\b", n) and aujourdhui.weekday() >= 5:
            samedi += timedelta(days=7)
        return samedi, samedi + timedelta(days=1)

    points = list(POINT.finditer(n))
    if not points:
        return None
    debut = _point(points[0], aujourdhui)
    if debut is None:
        return None

    fin = None
    if len(points) >= 2:
        fin = _point(points[1], aujourdhui, apres=debut if points[1].group("sem") else None)
    else:
        # « du 5 au 7 décembre » : « 5 » n'est pas un point (pas de mois) → on le cherche juste avant
        m = re.search(rf"\b(?:du|de|from|entre|between)?\s*(\d{{1,2}})\s*(?:au|a|to|et|and|-)\s*(\d{{1,2}})\s+({_M})\b", n)
        if m:
            mo = MOIS[m.group(3)]
            try:
                d1 = date(_annee(int(m.group(1)), mo, None, aujourdhui), mo, int(m.group(1)))
                d2 = date(_annee(int(m.group(2)), mo, None, aujourdhui), mo, int(m.group(2)))
                debut, fin = d1, d2
            except ValueError:
                pass  # date impossible (31 février…) : on garde la lecture précédente

    if fin is None:
        duree = re.search(r"\b(\d{1,2}|un|une|deux|trois|quatre|cinq|six|sept|one|two|three|four|five|six|seven)\s*(jours?|nuits?|days?|nights?|semaines?|weeks?)\b", n)
        if duree:
            mots = {"un": 1, "une": 1, "one": 1, "deux": 2, "two": 2, "trois": 3, "three": 3, "quatre": 4, "four": 4,
                    "cinq": 5, "five": 5, "six": 6, "sept": 7, "seven": 7}
            q = int(duree.group(1)) if duree.group(1).isdigit() else mots[duree.group(1)]
            jours = q * 7 if duree.group(2).startswith(("semaine", "week")) else q
            fin = debut + timedelta(days=max(1, jours) - 1)
        else:
            fin = debut
    if fin < debut:
        try:
            fin = fin.replace(year=fin.year + 1)
        except ValueError:
            return None
    return debut, fin


def libre(annonce, debut, fin):
    return (not Reservation.chevauchements(annonce, debut, fin).exists()
            and not annonce.periodes_bloquees(debut, fin).exists())


def prochaine_periode_libre(annonce, debut, fin, horizon=60):
    """Première période de même durée, libre, qui commence après `debut` (dans les `horizon` jours)."""
    duree = (fin - debut).days
    for k in range(1, horizon + 1):
        d = debut + timedelta(days=k)
        if libre(annonce, d, d + timedelta(days=duree)):
            return d, d + timedelta(days=duree)
    return None


def _date_texte(d, en):
    if en:
        return f"{EN_JOURS[d.weekday()]}, {EN_MOIS[d.month]} {d.day}"
    return f"{NOMS_JOURS[d.weekday()]} {d.day}{'er' if d.day == 1 else ''} {NOMS_MOIS[d.month]}"


def _periode_texte(debut, fin, en):
    if debut == fin:
        return f"on {_date_texte(debut, True)}" if en else f"le {_date_texte(debut, False)}"
    if en:
        return f"from {_date_texte(debut, True)} to {_date_texte(fin, True)}"
    return f"du {_date_texte(debut, False)} au {_date_texte(fin, False)}"


def _nombre(x):
    return f"{int(x)}" if x == int(x) else f"{x:.2f}"


def proposer(message, historique, user, chercher, en):
    """Renvoie la réponse de Zven si le message est une demande de réservation, sinon None.
    `chercher` : la recherche d'annonces de l'assistant (réutilisée pour trouver l'objet)."""
    n = normaliser(message)
    dates = extraire_dates(message)
    # une date, et soit une envie de réserver, soit un message très court (« samedi ») qui suit une recherche
    if not dates or not (INTENTION.search(n) or len(n.split()) <= 4):
        return None

    annonces, _ = chercher(message)
    if not annonces:
        # « samedi » tout court : l'objet est dans les messages précédents du visiteur
        for h in reversed(list(historique)):
            if isinstance(h, dict) and h.get("role") == "user":
                annonces, _ = chercher(str(h.get("texte", "")))
                if annonces:
                    break
    if not annonces:
        return None

    annonce = annonces[0]
    debut, fin = dates
    connecte = bool(user is not None and user.is_authenticated)
    jours = Reservation.nombre_jours(debut, fin)
    infos = {
        "annonce_id": annonce.pk, "titre": annonce.titre, "ville": annonce.ville,
        "photo": annonce.photos.all()[0].image.url if annonce.photos.exists() else None,
        "prix_jour": float(annonce.prix_jour), "caution": float(annonce.caution),
        "date_debut": debut.isoformat(), "date_fin": fin.isoformat(), "jours": jours,
        "total": float(Reservation.calculer_prix(annonce, debut, fin)),
        "connecte": connecte, "disponible": True, "raison": "", "alternative": None,
    }
    periode = _periode_texte(debut, fin, en)

    if debut < date.today():
        infos.update(disponible=False, raison="passe")
        texte = (f"That date has already passed. Which day would you like the {annonce.titre}?" if en
                 else f"Cette date est déjà passée. Pour quel jour voudrais-tu « {annonce.titre} » ?")
        return {"reponse": texte, "annonces": [annonce], "reservation": None}
    if (fin - debut).days >= DUREE_MAX:
        texte = (f"A rental can't last more than {DUREE_MAX} days. Could you pick shorter dates?" if en
                 else f"Une location ne peut pas dépasser {DUREE_MAX} jours. Tu peux choisir des dates plus courtes ?")
        return {"reponse": texte, "annonces": [annonce], "reservation": None}
    if connecte and annonce.proprietaire_id == user.pk:
        texte = (f"« {annonce.titre} » is your own item, so you can't book it 🙂" if en
                 else f"« {annonce.titre} » est ton propre objet, tu ne peux pas le réserver 🙂")
        return {"reponse": texte, "annonces": [annonce], "reservation": None}

    total = _nombre(infos["total"])
    if libre(annonce, debut, fin):
        if en:
            texte = (f"Good news: « {annonce.titre} » ({annonce.ville}) is free {periode}. "
                     f"{jours} day{'s' if jours > 1 else ''} × {_nombre(annonce.prix_jour)} DT = {total} DT, "
                     f"plus a {_nombre(annonce.caution)} DT deposit returned at the end.")
            texte += " Confirm below and I'll send the request to the owner." if connecte else " Log in to send the request."
        else:
            texte = (f"Bonne nouvelle : « {annonce.titre} » ({annonce.ville}) est libre {periode}. "
                     f"{jours} jour{'s' if jours > 1 else ''} × {_nombre(annonce.prix_jour)} DT = {total} DT, "
                     f"plus une caution de {_nombre(annonce.caution)} DT rendue au retour.")
            texte += " Confirme ci-dessous et j'envoie la demande au propriétaire." if connecte else " Connecte-toi pour envoyer la demande."
        return {"reponse": texte, "annonces": [], "reservation": infos}

    infos.update(disponible=False, raison="pris")
    autre = prochaine_periode_libre(annonce, debut, fin)
    if autre:
        a_debut, a_fin = autre
        infos["alternative"] = {
            "date_debut": a_debut.isoformat(), "date_fin": a_fin.isoformat(),
            "total": float(Reservation.calculer_prix(annonce, a_debut, a_fin)),
        }
        alt = _periode_texte(a_debut, a_fin, en)
        texte = (f"« {annonce.titre} » is already taken {periode}. It's free {alt} — want that instead?" if en
                 else f"« {annonce.titre} » est déjà pris {periode}. Il est libre {alt} : ça te va ?")
    else:
        texte = (f"« {annonce.titre} » is already taken {periode} and over the next weeks. Try another item?" if en
                 else f"« {annonce.titre} » est déjà pris {periode} et les semaines suivantes. On cherche un autre objet ?")
    return {"reponse": texte, "annonces": [], "reservation": infos}
