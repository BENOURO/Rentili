import re
import unicodedata


def normaliser(texte):
    """Minuscules, apostrophes et tirets transformés en espaces : « L'objet » → « l objet »."""
    t = (texte or "").lower()
    t = re.sub(r"[’'`\-_/]", " ", t)
    return t


def sans_accents(texte):
    return "".join(c for c in unicodedata.normalize("NFD", texte) if unicodedata.category(c) != "Mn")


def mots(texte):
    return re.findall(r"[a-zà-öø-ÿ0-9]+", normaliser(texte))
