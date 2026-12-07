"""Listes de mots pour l'analyse locale (repli quand Gemini n'est pas disponible). Français, avec quelques mots
en derja tunisienne écrite en lettres latines, courants dans les commentaires."""

POSITIFS = {
    "bien", "bon", "bonne", "super", "parfait", "parfaite", "excellent", "excellente", "top", "génial", "geniale",
    "génial", "propre", "rapide", "ponctuel", "ponctuelle", "sympa", "sympathique", "agréable", "merci", "recommande",
    "nickel", "impeccable", "fiable", "satisfait", "satisfaite", "content", "contente", "pratique", "neuf", "neuve",
    "efficace", "facile", "accueillant", "accueillante", "honnête", "bravo", "aimable", "fonctionne", "marche",
    "behi", "mezyen", "mzyena", "ya3tik", "saha", "3ajbni",
}
NEGATIFS = {
    "mauvais", "mauvaise", "nul", "nulle", "sale", "cassé", "cassée", "abîmé", "abîmée", "retard", "lent", "lente",
    "décevant", "décevante", "déçu", "déçue", "arnaque", "problème", "panne", "horrible", "impoli", "impolie",
    "désagréable", "jamais", "pire", "défectueux", "défectueuse", "manquant", "manquante", "sale", "cher", "chère",
    "annulé", "malhonnête", "menteur", "voleur", "fuit", "usé", "usée",
    "khayeb", "mouch", "ma3jbnich",
}
NEGATIONS = {"pas", "jamais", "aucun", "aucune", "ni", "mouch", "mich"}

INSULTES = {
    "con", "conne", "connard", "connasse", "salaud", "salope", "pute", "putain", "enculé", "encule", "batard",
    "bâtard", "fdp", "ntm", "idiot", "idiote", "imbécile", "abruti", "abrutie", "débile", "crétin", "crétine",
    "merde", "nique", "niquer", "bouffon", "minable",
    "zebi", "zabour", "nayek", "kahba", "9ahba", "mnayek", "7mar", "hmar", "kalb",
}
PAIEMENT_HORS_PLATEFORME = [
    "virement", "western union", "moneygram", "paypal", "d17", "flouci", "edinar", "e-dinar", "e dinar",
    "payer en dehors", "hors plateforme", "hors du site", "en dehors du site", "en dehors de rentili",
    "sans passer par", "en cash avant", "avance en liquide", "mandat",
]
CONTOURNEMENT_CONTACT = [
    "whatsapp", "whats app", "viber", "telegram", "messenger", "instagram", "insta", "snap", "snapchat",
    "appelle moi", "appelez moi", "mon numéro", "mon numero", "mon tel", "mon tél", "ecris moi sur", "écris moi sur",
]
