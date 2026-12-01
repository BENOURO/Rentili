# RENTILI : fonctionnalités avancées et IA

## 1. Activer Gemini (gratuit, 2 minutes)

Sans clé, tout fonctionne avec l'analyse locale (mots-clés, règles, statistiques). Avec la clé, Gemini
améliore le sentiment des avis (même en derja), la détection des faux avis, la modération des messages,
la rédaction des annonces et la lecture de la prévision.

1. Ouvrir https://aistudio.google.com/apikey et se connecter avec un compte Google.
2. Cliquer sur « Create API key » et copier la clé.
3. Dans `backend\`, copier `.env.example` en `.env`, puis coller la clé après `GEMINI_API_KEY=`.
4. Relancer `start.bat`. Dans l'espace administrateur, le badge en haut du tableau de bord passe à
   « Google Gemini (offre gratuite) ».

Le fichier `.env` est dans `.gitignore` : la clé ne part jamais sur GitHub. Ne la mettez pas dans le code.

## 2. Comptes de démonstration (mot de passe `rentili2026`)

| Compte | Pour montrer |
|---|---|
| `yasmine@rentili.tn` | « Pour vous » (préférences Camping, Photo, Tunis, 45 DT), recherche de messages (« forets »), modération |
| `karim@rentili.tn` | calendrier (bloquer des dates sur la tente), statistiques de mes annonces |
| `lina@rentili.tn` | email non vérifié : bandeau + « Renvoyer le lien » |
| `admin@rentili.tn` | espace administrateur : tableau de bord, signalements, avis suspects, utilisateurs, prévision |

## 3. User stories ajoutées

| US | Où | API |
|---|---|---|
| US07 Vérifier l'email | bandeau, `/verifier-email/<jeton>` | `POST /api/auth/verifier-email/`, `.../renvoyer/` |
| US08 Mot de passe oublié | `/mot-de-passe-oublie` | `POST /api/auth/mot-de-passe-oublie/`, `/api/auth/reinitialiser/` |
| US09 Gérer les comptes (admin) | `/administration/utilisateurs` | `GET/PATCH /api/administration/utilisateurs/` |
| US10 Connexion Google | bouton sur la connexion (si `GOOGLE_CLIENT_ID`) | `POST /api/auth/google/` |
| US11 Préférences | `/profil/preferences` | `GET/PUT /api/users/me/preferences/` |
| US12 Recommandations | « Pour vous » sur `/annonces` | `GET /api/ia/recommandations/` |
| US19 Sentiment des avis | badge sur chaque avis, résumé sur l'annonce | calculé à chaque avis |
| US20 Statistiques | `/mes-statistiques`, `/annonces/<id>/statistiques` | `GET /api/reservations/annonces/statistiques/` |
| US27 Calendrier | page de l'annonce | `/api/reservations/annonces/<id>/indisponibilites/` |
| US28 Prévision de la demande | `/administration/prevision` | `GET /api/ia/prevision-demande/` |
| US33 Signaler | lien « Signaler » (avis, annonce, membre, message) | `POST /api/administration/signalements/` |
| US34 Traiter les signalements | `/administration/signalements` | `.../traiter/`, `.../rejeter/` |
| US35 Faux avis | `/administration/avis` | score de 0 à 100 %, raisons |
| US36 Tableau de bord | `/administration` | `GET /api/administration/tableau-de-bord/` |
| US42 Recherche de messages | champ en haut de la messagerie | `GET /api/messaging/search/?q=` |
| US43 Modération des messages | insultes refusées, coordonnées masquées | `/administration/messages` |

## 4. Comment ça marche (pour l'oral)

- **Gemini** (`backend/ia/gemini.py`) : appel REST `generateContent` avec réponse JSON imposée, mis en cache.
  En cas d'absence de clé, de quota dépassé ou de coupure réseau, chaque fonctionnalité utilise son repli local.
- **Sentiment** : Gemini, sinon lexique français et derja avec gestion de la négation (« pas mauvais » = positif).
- **Faux avis** : règles explicables (texte trop court, note qui contredit le texte, texte copié, coordonnées,
  rafale d'avis, compte créé la veille) + avis de Gemini. À partir de 60 % l'avis attend un administrateur.
- **Recommandations** : filtrage par contenu (catégories préférées ou déjà louées, ville, budget, avis
  positifs, popularité). Chaque proposition affiche ses raisons.
- **Prévision** : lissage exponentiel double de Holt (niveau + tendance) sur 12 semaines, 4 semaines prévues.
- **Modération** : insultes → refus ; téléphone, email, lien → masqués ; WhatsApp, virement… → message signalé.

Tests : `python -m pytest` (162 tests, dont 41 dans `backend/tests_avance/`). Les tests n'appellent jamais Gemini.
