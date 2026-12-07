"""Aide à la rédaction d'une annonce : Gemini propose une description à partir du titre (repli : modèle de texte)."""
from . import gemini

CONSIGNE = (
    "Tu aides un particulier tunisien à rédiger l'annonce de location de son objet sur RENTILI. Écris en français "
    "une description honnête de 3 à 4 phrases (état, usage conseillé, ce qui est fourni, conditions de remise), "
    "sans inventer de caractéristiques techniques précises ni de prix. Réponds en JSON : "
    '{"description": "..."}'
)


def proposer(titre, categorie="", ville=""):
    rep = gemini.generer_json(CONSIGNE, f"Titre : {titre}\nCatégorie : {categorie}\nVille : {ville}")
    if isinstance(rep, dict) and rep.get("description"):
        return {"description": str(rep["description"])[:1500], "source": "gemini"}
    lieu = f" à {ville}" if ville else ""
    texte = (
        f"Je propose à la location : {titre}{lieu}. L'objet est propre, en bon état et vérifié avant chaque location. "
        "Idéal pour un usage ponctuel sans avoir à l'acheter. Remise en main propre, avec une courte démonstration "
        "si besoin. N'hésitez pas à me poser vos questions par la messagerie avant de réserver."
    )
    return {"description": texte, "source": "local"}
