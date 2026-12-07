"""Zven, l'assistant de RENTILI : un vrai dialogue sur le site.

1. On cherche d'abord dans les VRAIES annonces ce qui correspond au message (objet, ville, budget).
2. Gemini rédige la réponse à partir des règles du site et de ces annonces (il ne peut citer que celles-là).
3. Sans Gemini (pas de clé, quota, pas d'Internet), un cerveau local répond : questions fréquentes + recherche.
Le visiteur reçoit toujours une réponse, et les annonces trouvées s'affichent en cartes cliquables.
"""
import re
import unicodedata

from reservations.models import Annonce

from . import gemini, reservation_chat

LONGUEUR_MAX = 500  # caractères par message
HISTORIQUE_MAX = 8  # derniers échanges envoyés à Gemini

REGLES = """RENTILI est un site tunisien de location d'objets entre particuliers.
- Inscription gratuite ; le même compte sert à louer et à proposer des objets.
- Prix d'une location = prix par jour × nombre de jours, jour de début et jour de fin compris
  (ex. tente à 25 DT/jour du jeudi au samedi = 3 jours = 75 DT).
- La caution est fixée par le propriétaire, affichée à part, et rendue au retour de l'objet. Elle n'est pas dans le prix.
- Aucun paiement au moment de la demande : le propriétaire doit d'abord accepter.
- Le propriétaire accepte ou refuse chaque demande, souvent avec un motif ; on peut alors choisir d'autres dates.
- Une demande en attente s'annule à tout moment ; une réservation acceptée peut être annulée par le locataire
  ou le propriétaire tant que la location n'a pas commencé.
- Un objet déjà réservé sur une période ne peut pas l'être une seconde fois ; le propriétaire peut aussi bloquer des dates.
- Email et téléphone restent privés : le profil public montre le nom, la ville, l'ancienneté et les avis.
  Tout se règle par la messagerie du site.
- Après une location terminée, on peut laisser un avis (note et commentaire).
- Publier une annonce : menu Objets → « Publier une annonce » : titre, catégorie, ville, prix par jour, caution, photos.
- Mot de passe oublié : lien « Mot de passe oublié ? » sur la page de connexion.
- Supprimer son compte : depuis le profil ; les données personnelles sont effacées et les réservations à venir annulées."""

CONSIGNE = """Tu es Zven, l'assistant du site RENTILI (petite mascotte ronde et bleue, sympathique et serviable).
Réponds dans la langue du visiteur (français, anglais ou arabe/derja tunisienne), en tutoyant, en 1 à 5 phrases
claires et utiles. Tu réponds à TOUTES les questions raisonnables, même hors du site (culture générale, conseils,
explications), brièvement et honnêtement ; quand c'est pertinent, fais le lien avec RENTILI (louer plutôt qu'acheter,
trouver un objet). Pour tout ce qui concerne RENTILI, appuie-toi UNIQUEMENT sur les règles du site et sur les annonces
fournies : n'invente jamais d'annonce, de prix, de disponibilité ni de fonctionnalité ; si l'information manque,
dis-le et indique où regarder sur le site. Si des annonces correspondent, présente-les brièvement (titre, ville,
prix par jour) et renvoie leurs identifiants. Ne demande jamais de mot de passe ni de coordonnées bancaires, et
refuse poliment ce qui serait dangereux ou illégal.
Réponds en JSON : {"reponse": "...", "annonces": [identifiants parmi ceux fournis], "suggestions": ["question courte", ...]}"""

# ---- compréhension du message (sans IA) ----

def normaliser(texte):
    t = unicodedata.normalize("NFD", str(texte).lower())
    return "".join(c for c in t if unicodedata.category(c) != "Mn")


SYNONYMES = {  # mot du visiteur -> catégorie
    "perceuse": "bricolage", "visseuse": "bricolage", "outil": "bricolage", "bricoler": "bricolage", "marteau": "bricolage",
    "tente": "camping", "camper": "camping", "duvet": "camping", "randonnee": "camping",
    "appareil": "photo", "camera": "photo", "canon": "photo", "objectif": "photo", "reflex": "photo", "photographe": "photo",
    "sono": "evenementiel", "enceinte": "evenementiel", "haut-parleur": "evenementiel", "soiree": "evenementiel",
    "fete": "evenementiel", "mariage": "evenementiel", "musique": "evenementiel",
    "tondeuse": "jardin", "gazon": "jardin", "jardinage": "jardin", "pelouse": "jardin",
    "poussette": "puericulture", "bebe": "puericulture", "enfant": "puericulture",
    # anglais
    "drill": "bricolage", "tool": "bricolage", "tools": "bricolage", "screwdriver": "bricolage",
    "tent": "camping", "camp": "camping", "hiking": "camping",
    "camera": "photo", "photography": "photo", "lens": "photo",
    "speaker": "evenementiel", "speakers": "evenementiel", "party": "evenementiel", "wedding": "evenementiel", "sound": "evenementiel",
    "mower": "jardin", "lawn": "jardin", "garden": "jardin",
    "stroller": "puericulture", "pram": "puericulture", "baby": "puericulture",
}
MOTS_VIDES = set("""je tu il elle on nous vous ils elles le la les un une des du de d l au aux et ou mais donc or ni car
a est suis es sont ai as avez ont pour par sur dans avec sans chez ce cet cette ces mon ma mes ton ta tes son sa ses
qui que quoi quel quelle quels quelles comment combien est-ce y en ne pas plus moins tres bien bon bonne veux voudrais
cherche chercher besoin louer location loue trouver trouve avoir il-y faut peux peut pouvez objet objets quelque chose
svp stp merci bonjour salut hello coucou zven rentili jour jours dt dinars prix demain samedi dimanche semaine
the a an i you he she we they it is are am be to of for in on at with and or but my your me want need looking
look find have has do does can could would like some any please hi hey thanks rent rental renting price day days""".split())


def _intention_recherche(n):
    return bool(re.search(r"\b(cherche|besoin|louer|loue|trouve|trouver|dispo|disponible|avez|y a|il y a|recherche|veux|voudrais|propose[sz]?|need|want|looking|find|rent|borrow|available)\b", n))


def chercher_annonces(message, limite=4):
    """Annonces actives qui correspondent au message : catégorie (ou synonyme), ville, budget, mots du titre."""
    n = normaliser(message)
    mots = [m for m in re.findall(r"[a-z0-9-]+", n) if len(m) >= 3 and m not in MOTS_VIDES]
    annonces = list(Annonce.objects.filter(active=True).select_related("categorie", "proprietaire"))
    if not annonces:
        return [], {}

    villes = {normaliser(a.ville): a.ville for a in annonces if a.ville}
    ville = next((v for nv, v in villes.items() if re.search(rf"\b{re.escape(nv)}\b", n)), None)
    budget = None
    m = re.search(r"(moins de|max(?:imum)?|budget(?: de)?|pas plus de|<=?|jusqu'?a)\s*(\d+)", n)
    if m:
        budget = int(m.group(2))
    cats = {SYNONYMES[mm] for mm in mots if mm in SYNONYMES}
    cats |= {normaliser(a.categorie.nom) for a in annonces if a.categorie and normaliser(a.categorie.nom) in mots}

    def score(a):
        s = 0
        texte = normaliser(f"{a.titre} {a.description}")
        if a.categorie and normaliser(a.categorie.nom) in cats:
            s += 3
        s += sum(2 for mm in mots if mm in normaliser(a.titre))
        s += sum(1 for mm in mots if mm in texte and mm not in normaliser(a.titre))
        return s

    trouves = []
    for a in annonces:
        if ville and normaliser(a.ville) != normaliser(ville):
            continue
        if budget is not None and a.prix_jour > budget:
            continue
        s = score(a)
        # une ville ou un budget seuls suffisent si le visiteur cherche quelque chose
        if s > 0 or ((ville or budget is not None) and not mots_objet(mots, villes)):
            trouves.append((s, a))
    trouves.sort(key=lambda x: (-x[0], x[1].prix_jour))
    filtres = {"ville": ville, "budget": budget, "categories": sorted(cats)}
    return [a for _, a in trouves[:limite]], filtres


def mots_objet(mots, villes):
    """Les mots du message qui décrivent un objet (pas une ville)."""
    return [m for m in mots if m not in villes and not m.isdigit()]


# ---- réponses du cerveau local ----

MOTS_ANGLAIS = set("the i you is are what how why where when can could do does want need have my your please hello hi hey thanks thank rent buy sell house help who which".split())


def langue(message):
    """« en » si le message est surtout en anglais, sinon « fr »."""
    mots = re.findall(r"[a-z']+", normaliser(message))
    return "en" if mots and sum(m in MOTS_ANGLAIS for m in mots) / len(mots) >= 0.25 else "fr"


# (motif, réponse en français, réponse en anglais) — du plus précis au plus général
FAQ = [
    (r"\b(bonjour|salut|hello|hi|hey|coucou|bonsoir|cc|slt|ahla|aslema|salam)\b",
     "Salut ! Moi c'est Zven. Dis-moi ce que tu cherches (« une tente à Tunis », « une sono pour samedi ») "
     "ou pose-moi une question sur la location.",
     "Hi! I'm Zven. Tell me what you're looking for (\"a tent in Tunis\", \"a speaker for Saturday\") "
     "or ask me anything about renting on RENTILI."),
    (r"\b(merci|thanks?|thank you|top|parfait|super|genial|great)\b", "Avec plaisir ! Autre chose ?", "You're welcome! Anything else?"),
    (r"\b(qui es|t'es qui|tu es qui|ton nom|c'est quoi zven|tu fais quoi|who are you|your name|what can you do)\b",
     "Je suis Zven, l'assistant de RENTILI. Je t'aide à trouver un objet à louer et je réponds à tes questions "
     "sur les prix, la caution, les réservations et ton compte.",
     "I'm Zven, RENTILI's assistant. I help you find items to rent and answer questions about prices, "
     "deposits, bookings and your account."),
    # hors du périmètre : on explique ce que fait RENTILI et on propose une piste utile
    (r"\b(maison|appartement|appart|studio|villa|logement|immobilier|terrain|house|home|apartment|flat|real estate|property)\b",
     "RENTILI ne propose pas de logements : c'est de la location d'objets entre particuliers (outils, matériel de "
     "camping, appareils photo, sono, jardin, puériculture…). Pour un logement, regarde plutôt un site immobilier. "
     "Mais si tu déménages ou fais des travaux, je peux te trouver une perceuse ou du matériel !",
     "RENTILI doesn't list houses or apartments: it's for renting everyday items between people (tools, camping "
     "gear, cameras, speakers, garden and baby equipment…). For housing, try a real-estate website. But if you're "
     "moving or renovating, I can find you a drill or other equipment!"),
    (r"\b(achet|acheter|achat|vendre|vente|buy|buying|purchase|sell|selling)\b",
     "Sur RENTILI on ne vend ni n'achète : on loue. C'est souvent bien moins cher pour un usage ponctuel "
     "(tu paies seulement les jours où tu t'en sers). Dis-moi l'objet et je regarde s'il est à louer.",
     "On RENTILI you don't buy or sell: you rent. For occasional use it's usually much cheaper (you only pay "
     "for the days you need it). Tell me the item and I'll check if someone rents it."),
    (r"\b(voiture|auto|moto|scooter|car|motorbike|vehicle)\b",
     "Les véhicules ne sont pas proposés sur RENTILI pour l'instant : on y trouve surtout des outils, du matériel "
     "de camping, des appareils photo, de la sono, du jardin et de la puériculture.",
     "Vehicles aren't listed on RENTILI for now: you'll mostly find tools, camping gear, cameras, speakers, "
     "garden and baby equipment."),
    (r"\b(travail|emploi|job|stage|recrut|work|hiring|internship)\b",
     "RENTILI ne propose pas d'offres d'emploi. En revanche, tu peux gagner un peu d'argent en louant les objets "
     "qui dorment chez toi : menu Objets → « Publier une annonce ».",
     "RENTILI doesn't post job offers. But you can earn some money by renting out items you don't use: "
     "Objets menu → \"Publier une annonce\"."),
    (r"\bcaution|deposit\b", "La caution est fixée par le propriétaire et affichée à part sur l'annonce. "
     "Elle est rendue au retour de l'objet et ne fait pas partie du prix de la location.",
     "The deposit is set by the owner and shown separately on the listing. It's returned when you bring the item "
     "back and isn't part of the rental price."),
    (r"\b(combien|prix|cout|coute|tarif|calcul|total|how much|cost|price|fee)\b",
     "Le prix d'une location, c'est le prix par jour × le nombre de jours, jour de début et jour de fin compris. "
     "Une tente à 25 DT/jour du jeudi au samedi fait 3 jours, soit 75 DT. Le total s'affiche quand tu choisis tes dates.",
     "A rental costs the daily price × the number of days, first and last day included. A tent at 25 DT/day from "
     "Thursday to Saturday is 3 days, so 75 DT. The total shows up as soon as you pick your dates."),
    (r"\b(pai|payer|paye|paiement|carte|argent|virement|pay|payment|card|money)", "Rien n'est payé au moment de la demande : "
     "le propriétaire doit d'abord accepter. Vous vous organisez ensuite par la messagerie.",
     "Nothing is paid when you send a request: the owner has to accept first. You then sort things out through the messaging."),
    (r"\b(annul|cancel)", "Une demande en attente s'annule à tout moment. Une réservation acceptée peut être annulée "
     "par toi ou par le propriétaire tant que la location n'a pas commencé. Tout se fait dans « Mes réservations ».",
     "A pending request can be cancelled anytime. An accepted booking can be cancelled by you or the owner as long "
     "as the rental hasn't started. Everything is in \"Mes réservations\"."),
    (r"\b(refus|declin|reject)", "Le propriétaire peut refuser une demande, en général avec un motif. "
     "Tu peux alors choisir d'autres dates ou un autre objet.",
     "The owner can decline a request, usually with a reason. You can then pick other dates or another item."),
    (r"\b(mot de passe|mdp|password)\b", "Sur la page de connexion, clique « Mot de passe oublié ? » : "
     "tu reçois un lien par email pour en choisir un nouveau.",
     "On the login page, click \"Mot de passe oublié ?\": you'll get an email link to choose a new password."),
    (r"\b(supprim\w* (mon )?compte|effacer (mon )?compte|desinscri|delete (my )?account)", "Depuis ton profil, en un clic. "
     "Tes données personnelles sont effacées et tes réservations à venir sont annulées.",
     "From your profile, in one click. Your personal data is erased and your upcoming bookings are cancelled."),
    (r"\b(inscri|creer un compte|creer mon compte|gratuit|abonnement|sign up|register|account|free)", "L'inscription est gratuite, "
     "sans abonnement, et le même compte sert à louer et à proposer tes objets. Il suffit d'un email, d'un mot de passe et de ton nom.",
     "Signing up is free, with no subscription, and the same account lets you rent and list items. You just need "
     "an email, a password and your name."),
    (r"\b(telephone|numero|email|mail|coordonnees|prive|confidential|privacy|phone)", "Ton email et ton téléphone restent privés. "
     "Ton profil public montre seulement ton nom, ta ville, ton ancienneté et tes avis. Tout se règle par la messagerie.",
     "Your email and phone stay private. Your public profile only shows your name, city, membership date and reviews. "
     "Everything happens through the messaging."),
    (r"\b(publi|mettre en location|proposer (un|mon|mes)|mes objets|annonce|list (my|an?)|post)", "Pour proposer un objet : menu Objets → "
     "« Publier une annonce ». Ajoute un titre, une catégorie, ta ville, un prix par jour, une caution et des photos. "
     "Tu recevras les demandes et tu décideras pour chacune.",
     "To list an item: Objets menu → \"Publier une annonce\". Add a title, a category, your city, a daily price, "
     "a deposit and photos. You'll receive requests and decide on each one."),
    (r"\b(avis|noter|note|commentaire|review|rating)\b", "Après une location terminée, tu peux laisser un avis avec une note. "
     "Les avis aident toute la communauté à louer en confiance.",
     "After a completed rental you can leave a review with a rating. Reviews help everyone rent with confidence."),
    (r"\b(message|contacter|ecrire|discuter|contact|chat)\b", "Sur l'annonce, clique « Contacter le propriétaire » : "
     "la conversation s'ouvre dans ta messagerie RENTILI.",
     "On the listing, click \"Contacter le propriétaire\": the conversation opens in your RENTILI messages."),
    (r"\b(dispo|disponib|calendrier|dates?|available|availability|calendar)\b", "Sur chaque annonce, le calendrier montre les jours libres ; "
     "les jours déjà réservés ou bloqués sont barrés. Sur la page Objets, le filtre « Disponible du / Au » "
     "ne garde que les objets libres à tes dates.",
     "Each listing has a calendar showing free days; booked or blocked days are crossed out. On the Objets page, "
     "the \"Disponible du / Au\" filter keeps only items free on your dates."),
    (r"\b(c'est quoi rentili|rentili c'est|comment ca marche|fonctionne|what is rentili|how does it work|how it works)\b",
     "RENTILI met en relation des particuliers en Tunisie : les uns louent les objets qui dorment chez eux, les autres "
     "les empruntent pour quelques jours au lieu de les acheter. Tu choisis un objet et tes dates, tu envoies une demande "
     "(sans payer), le propriétaire accepte, vous vous organisez par message, puis tu laisses un avis.",
     "RENTILI connects people in Tunisia: some rent out items they don't use, others borrow them for a few days "
     "instead of buying. You pick an item and dates, send a request (no payment), the owner accepts, you arrange "
     "the handover by message, then leave a review."),
]
SUGGESTIONS = ["Je cherche une tente", "Je veux la sono samedi", "Comment marche la caution ?"]
SUGGESTIONS_EN = ["I need a tent", "I want the sound system on Saturday", "How does the deposit work?"]


def _apercu_catalogue(en):
    """Ce qu'on trouve vraiment sur le site en ce moment : catégories et nombre d'objets."""
    from django.db.models import Count
    from reservations.models import Categorie
    cats = (Categorie.objects.filter(annonces__active=True).annotate(n=Count("annonces")).order_by("-n")[:6])
    liste = ", ".join(f"{c.nom.lower()} ({c.n})" for c in cats)
    if not liste:
        return ""
    return f" Right now you'll find: {liste}." if en else f" En ce moment, on trouve : {liste}."


def _dt(x):
    """60.00 -> « 60 », 12.50 -> « 12.50 »."""
    return f"{int(x)}" if x == int(x) else f"{x:.2f}"


def _local(message, annonces, filtres):
    n = normaliser(message)
    en = langue(message) == "en"
    if annonces:
        crit = []
        if filtres.get("ville"):
            crit.append(f"in {filtres['ville']}" if en else f"à {filtres['ville']}")
        if filtres.get("budget") is not None:
            crit.append(f"up to {filtres['budget']} DT/day" if en else f"à {filtres['budget']} DT/jour maximum")
        suite = f" {' '.join(crit)}" if crit else ""
        unite = "DT/day" if en else "DT/jour"
        lignes = ", ".join(f"{a.titre} ({a.ville}, {_dt(a.prix_jour)} {unite})" for a in annonces[:3])
        if en:
            return (f"I found {len(annonces)} item{'s' if len(annonces) > 1 else ''}{suite}: {lignes}. "
                    "Open a listing to see its free dates and send a booking request.")
        return (f"J'ai trouvé {len(annonces)} objet{'s' if len(annonces) > 1 else ''}{suite} : {lignes}. "
                "Ouvre une annonce pour voir ses dates libres et demander une réservation.")
    for motif, fr, anglais in FAQ:
        if re.search(motif, n):
            return anglais if en else fr
    catalogue = _apercu_catalogue(en)
    if _intention_recherche(n):
        if en:
            return ("I couldn't find a matching item right now." + catalogue +
                    " Try another word (\"drill\", \"tent\", \"speaker\"…) or browse everything on the Objets page.")
        crit = " ".join(c for c in [f"à {filtres['ville']}" if filtres.get("ville") else "",
                                     f"sous {filtres['budget']} DT/jour" if filtres.get("budget") is not None else ""] if c)
        return (f"Je n'ai rien trouvé {crit or 'qui corresponde'} pour l'instant." + catalogue +
                " Essaie un autre mot (« perceuse », « tente », « sono »…) ou regarde tous les objets sur la page Objets.")
    # question hors de ce que je sais traiter sans IA : on reste utile quand même
    if en:
        return ("I'm RENTILI's assistant, so I'm best at renting questions: finding an item, prices, deposits, "
                "bookings, your account." + catalogue + " Tell me what you need and I'll look for it!")
    return ("Je suis l'assistant de RENTILI : je suis surtout calé sur la location — trouver un objet, les prix, "
            "la caution, les réservations, ton compte." + catalogue + " Dis-moi ce dont tu as besoin et je cherche pour toi !")


def repondre(message, historique=(), page="", user=None):
    message = str(message or "").strip()[:LONGUEUR_MAX]
    en = langue(message) == "en"

    # « Je veux la sono samedi » : Zven prépare la réservation (local, avant Gemini)
    resa = reservation_chat.proposer(message, historique, user, chercher_annonces, en)
    if resa:
        return {
            "reponse": resa["reponse"], "annonces": resa["annonces"], "reservation": resa["reservation"],
            "suggestions": (["How does the deposit work?", "Show me other items"] if en
                            else ["Comment marche la caution ?", "Montre-moi d'autres objets"]),
            "source": "local",
        }

    annonces, filtres = chercher_annonces(message)

    if gemini.est_configure():
        catalogue = [
            {"id": a.pk, "titre": a.titre, "categorie": a.categorie.nom if a.categorie else "", "ville": a.ville,
             "prix_jour": float(a.prix_jour), "caution": float(a.caution)}
            for a in annonces
        ]
        echanges = [f"{'Visiteur' if h.get('role') == 'user' else 'Zven'} : {str(h.get('texte', ''))[:LONGUEUR_MAX]}"
                    for h in list(historique)[-HISTORIQUE_MAX:] if isinstance(h, dict)]
        prenom = getattr(user, "first_name", "") if user is not None and user.is_authenticated else ""
        texte = (f"Règles du site :\n{REGLES}\n\nPage ouverte : {page or '/'}\n"
                 f"Visiteur : {prenom or 'non connecté'}\n"
                 f"Annonces correspondant au message (les seules que tu peux citer) : {catalogue}\n\n"
                 f"Conversation :\n" + "\n".join(echanges + [f"Visiteur : {message}"]))
        rep = gemini.generer_json(CONSIGNE, texte)
        if isinstance(rep, dict) and rep.get("reponse"):
            ids = {a.pk for a in annonces}
            choisis = [int(i) for i in rep.get("annonces", []) if str(i).isdigit() and int(i) in ids]
            suggestions = [str(s)[:60] for s in rep.get("suggestions", []) if s][:3]
            return {
                "reponse": str(rep["reponse"])[:1200],
                "annonces": [a for a in annonces if a.pk in choisis],
                "suggestions": suggestions or SUGGESTIONS,
                "source": "gemini",
            }

    return {"reponse": _local(message, annonces, filtres), "annonces": annonces[:3],
            "suggestions": SUGGESTIONS_EN if langue(message) == "en" else SUGGESTIONS, "source": "local"}
