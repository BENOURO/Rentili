"""Client minimal de l'API Gemini.

Deux sortes de clés marchent, le code reconnaît laquelle est dans .env :
- clé Google AI Studio (commence par « AIza ») -> generativelanguage.googleapis.com ;
- clé Vertex AI en mode express (commence par « AQ. ») -> aiplatform.googleapis.com.

- La clé vient de `GEMINI_API_KEY` (fichier backend/.env) : jamais écrite dans le code.
- Sans clé, sans Internet ou en cas d'erreur, `generer_json` renvoie None et chaque fonctionnalité
  utilise son repli local : l'application marche toujours, Gemini améliore seulement les résultats.
- Les réponses sont mises en cache (même question = pas de nouvel appel) pour rester dans le quota gratuit.
"""
import hashlib
import json
import logging
import urllib.error
import urllib.request

from django.conf import settings
from django.core.cache import cache

log = logging.getLogger(__name__)
API = "https://generativelanguage.googleapis.com/v1beta"
API_VERTEX = "https://aiplatform.googleapis.com/v1/publishers/google"
# Vertex n'a pas l'alias « gemini-flash-latest » : on essaie ces modèles dans l'ordre
MODELES_VERTEX = ["gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-2.0-flash-001"]
_modele_resolu = None


def est_vertex():
    return settings.GEMINI_API_KEY.strip().startswith("AQ.")


def est_configure():
    return bool(getattr(settings, "GEMINI_API_KEY", ""))


def _appel(methode, url, corps=None, delai=8):
    req = urllib.request.Request(
        url, method=methode,
        data=json.dumps(corps).encode() if corps is not None else None,
        headers={"Content-Type": "application/json", "x-goog-api-key": settings.GEMINI_API_KEY.strip()},
    )
    with urllib.request.urlopen(req, timeout=delai) as rep:
        return json.loads(rep.read().decode())


def _modele():
    """Le modèle choisi dans .env, sinon un modèle « flash » disponible pour cette clé (les noms changent souvent)."""
    global _modele_resolu
    if _modele_resolu:
        return _modele_resolu
    voulu = getattr(settings, "GEMINI_MODEL", "") or "gemini-flash-latest"
    if est_vertex() and voulu == "gemini-flash-latest":
        voulu = MODELES_VERTEX[0]
    _modele_resolu = voulu
    return voulu


def _chercher_modele_flash():
    global _modele_resolu
    if est_vertex():  # pas de liste de modèles avec une clé express : on passe au suivant de la liste
        reste = [m for m in MODELES_VERTEX if m != _modele_resolu]
        suivants = MODELES_VERTEX[MODELES_VERTEX.index(_modele_resolu) + 1:] if _modele_resolu in MODELES_VERTEX else reste
        _modele_resolu = suivants[0] if suivants else None
        return _modele_resolu
    try:
        modeles = _appel("GET", f"{API}/models").get("models", [])
    except Exception:  # noqa: BLE001
        return None
    exclus = ("tts", "live", "image", "audio", "embedding", "preview", "exp")
    candidats = [m["name"].split("/", 1)[1] for m in modeles
                 if "generateContent" in m.get("supportedGenerationMethods", []) and "flash" in m.get("name", "")
                 and not any(x in m["name"] for x in exclus)]
    if candidats:
        _modele_resolu = "gemini-flash-latest" if "gemini-flash-latest" in candidats else sorted(candidats)[-1]
    return _modele_resolu if candidats else None


def generer_json(consigne, texte, cle_cache=None):
    """Demande à Gemini une réponse JSON. Renvoie un dict, ou None si Gemini n'est pas utilisable."""
    if not est_configure():
        return None
    cle = "gemini:" + hashlib.sha256(f"{consigne}\n{texte}".encode()).hexdigest()
    deja = cache.get(cle)
    if deja is not None:
        return deja
    corps = {
        "systemInstruction": {"parts": [{"text": consigne}]},
        "contents": [{"role": "user", "parts": [{"text": texte}]}],
        "generationConfig": {"responseMimeType": "application/json"},
    }
    for essai in range(len(MODELES_VERTEX) + 1):
        try:
            base = API_VERTEX if est_vertex() else API
            rep = _appel("POST", f"{base}/models/{_modele()}:generateContent", corps)
            brut = rep["candidates"][0]["content"]["parts"][0]["text"]
            resultat = json.loads(brut)
            cache.set(cle, resultat, 60 * 60 * 24)
            return resultat
        except urllib.error.HTTPError as err:
            if err.code == 404 and _chercher_modele_flash():
                continue  # nom de modèle inconnu : on prend un modèle flash disponible et on réessaie
            _signaler(f"HTTP {err.code} : {_detail(err)}")
            return None
        except Exception as err:  # noqa: BLE001  (réseau coupé, quota, réponse illisible…)
            _signaler(str(err))
            return None
    return None


def _detail(err):
    try:
        return json.loads(err.read().decode()).get("error", {}).get("message", "")[:300]
    except Exception:  # noqa: BLE001
        return ""


def _signaler(raison):
    """Visible dans la console du serveur : l'IA a utilisé son repli local, et pourquoi."""
    log.warning("Gemini indisponible (%s), repli local", raison)
    print(f"[RENTILI] Gemini indisponible, repli local : {raison}")
