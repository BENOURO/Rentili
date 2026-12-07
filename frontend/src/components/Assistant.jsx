import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { createAvatar } from '@bible-strong/avatar-react'
import { api } from '../api/client'
import ZvenReservation from './ZvenReservation'
import { bienvenueEnAttente, bienvenueVue, chargerResume, EVT_BIENVENUE } from './arrivee'
import useDictee, { dicteePossible } from './useDictee'
import { infosLangue, useLangue, useT } from '../i18n'
import { useAuth } from '../auth/AuthContext'
import personnage from '../assets/assistant.avatar.json'
import { bibliotheque } from './mascotteLibrary'
import useMascotte from './useMascotte'
import useRegard from './useRegard'
import './Assistant.css'

/*
 * Zven, l'assistant de RENTILI (3e de la famille : Kirby à l'inscription, Cloudee à la connexion).
 * - Il flotte et suit la souris à distance ; il s'arrête quand on s'approche pour le cliquer,
 *   et retourne dans son coin quand la souris se repose ou que la discussion est ouverte.
 * - Un clic ouvre une vraie discussion : il répond aux questions et cherche dans les annonces (/api/ia/assistant/).
 * Il se cache là où un cousin occupe déjà la page.
 */
const Mascotte = createAvatar(personnage)
const LIBRARY = bibliotheque()
const NOM = 'Zven' // le nom affiché ; change-le ici si tu veux
const CACHE_SUR = ['/inscription', '/connexion'] // Kirby et Cloudee sont déjà là
const CLE = 'rentili-zven' // la discussion survit au changement de page (sessionStorage)
const TAILLE = 76 // diamètre de la bulle de Zven
const ECART = { x: 64, y: 56 } // où il flotte par rapport au curseur
const PROCHE = 140 // la souris s'approche : il s'arrête pour qu'on puisse le cliquer
const REPOS_MS = 3500 // souris immobile : il rentre dans son coin
// Zven reste dans son coin (il flotte sur place) : quand il suivait le curseur, il cachait le contenu de la page.
// Passer à true pour retrouver ce comportement.
const SUIT_LE_CURSEUR = false
const DEPART = ['Je cherche une tente', 'Je veux la sono samedi', 'Comment marche la caution ?']

/** Le premier message de Zven, adapté à la page. */
function conseil(chemin, t) {
  if (chemin === '/') return t('Salut, moi c\'est Zven ! Dis-moi ce que tu cherches, je fouille les annonces pour toi.')
  if (chemin === '/annonces/publier' || /\/modifier$/.test(chemin)) return t('Une bonne photo et un prix juste attirent plus de demandes. Je peux répondre à tes questions sur la publication.')
  if (/^\/annonces\/\d+\/statistiques/.test(chemin)) return t('Ici, tu vois les vues, les demandes et les revenus de ton annonce. Une question ?')
  if (/^\/annonces\/\d+/.test(chemin)) return t('Choisis tes dates dans le calendrier : le prix total se calcule tout seul. Rien n\'est payé avant l\'accord du propriétaire.')
  if (chemin.startsWith('/annonces')) return t('Dis-moi ce que tu cherches (« une tente à Tunis », « une sono à moins de 70 DT ») et je te montre les annonces.')
  if (chemin.startsWith('/reservations')) return t('Une question sur une réservation, une annulation ou la caution ? Je t\'explique.')
  if (chemin.startsWith('/messages')) return t('Ton numéro et ton email restent privés : organise la remise de l\'objet ici. Besoin d\'aide ?')
  if (chemin.startsWith('/profil')) return t('Un profil avec une présentation et ta ville inspire plus confiance. Une question sur ton compte ?')
  return t('Salut, moi c\'est Zven ! Pose-moi une question sur RENTILI, ou dis-moi ce que tu cherches.')
}

const lire = () => { try { return JSON.parse(sessionStorage.getItem(CLE)) || null } catch { return null } }
const ecrire = (v) => { try { sessionStorage.setItem(CLE, JSON.stringify(v)) } catch { /* stockage indisponible */ } }
const SOURIS = typeof window !== 'undefined' && window.matchMedia('(hover: hover) and (pointer: fine)').matches
const REDUIT = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Zven flotte : un ressort l'amène vers sa cible (près du curseur, ou son coin), avec un léger balancement.
 *  Renvoie la ref à poser sur la bulle. */
function useFlotte(docke, present) {
  const bouton = useRef(null)
  const dockeRef = useRef(docke)
  useEffect(() => { dockeRef.current = docke })
  useEffect(() => {
    const el = bouton.current
    if (!el) return undefined
    const coin = () => [window.innerWidth - TAILLE - 22, window.innerHeight - TAILLE - 22]
    if (!SOURIS || REDUIT) { // téléphone ou moins d'animations : il reste dans son coin
      const placer = () => { const [x, y] = coin(); el.style.transform = `translate3d(${x}px, ${y}px, 0)` }
      placer()
      window.addEventListener('resize', placer)
      return () => window.removeEventListener('resize', placer)
    }
    const souris = { x: -1, y: -1, t: 0 }
    const pos = coin()
    const vit = [0, 0]
    let avant = performance.now()
    let raf = 0
    const bouge = (e) => { souris.x = e.clientX; souris.y = e.clientY; souris.t = performance.now() }
    window.addEventListener('pointermove', bouge, { passive: true })

    const boucle = (now) => {
      raf = window.requestAnimationFrame(boucle)
      const dt = Math.min(0.05, (now - avant) / 1000)
      avant = now
      const distance = Math.hypot(souris.x - (pos[0] + TAILLE / 2), souris.y - (pos[1] + TAILLE / 2))
      let cible
      if (!SUIT_LE_CURSEUR || dockeRef.current || souris.t === 0 || now - souris.t > REPOS_MS) cible = coin()
      else if (distance < PROCHE) cible = [pos[0], pos[1]] // on vient le chercher : il attend
      else {
        // à côté du curseur, du côté où il y a de la place, sans sortir de l'écran ni passer sous la barre du haut
        const dx = souris.x > window.innerWidth - 200 ? -ECART.x - TAILLE : ECART.x
        const dy = souris.y > window.innerHeight - 180 ? -ECART.y - TAILLE : ECART.y
        cible = [
          Math.min(window.innerWidth - TAILLE - 12, Math.max(12, souris.x + dx)),
          Math.min(window.innerHeight - TAILLE - 12, Math.max(76, souris.y + dy)),
        ]
      }
      for (let i = 0; i < 2; i += 1) { // ressort souple : il traîne un peu derrière le curseur
        vit[i] += (14 * (cible[i] - pos[i]) - 7.5 * vit[i]) * dt
        pos[i] += vit[i] * dt
      }
      const balance = Math.sin(now / 650) * 4 // il flotte
      el.style.transform = `translate3d(${pos[0]}px, ${pos[1] + balance}px, 0)`
    }
    raf = window.requestAnimationFrame(boucle)
    return () => { window.cancelAnimationFrame(raf); window.removeEventListener('pointermove', bouge) }
  }, [present])
  return bouton
}

/** La phrase de Zven juste après la connexion : la chose la plus utile du moment, d'après le résumé du serveur. */
function phraseAccueil(r, origine, t) {
  const p = r?.prochaine_location
  if (p && (p.en_cours || p.dans_jours <= 3)) {
    const quand = p.en_cours ? 'en_cours' : p.dans_jours === 0 ? 'auj' : p.dans_jours === 1 ? 'demain' : 'bientot'
    const textes = p.role === 'locataire' ? {
      en_cours: t('Ta location de « {titre} » est en cours. Pense à la date de retour !', { titre: p.titre }),
      auj: t("Ta location de « {titre} » commence aujourd'hui !", { titre: p.titre }),
      demain: t('Ta location de « {titre} » commence demain.', { titre: p.titre }),
      bientot: t('Ta location de « {titre} » commence dans {n} jours.', { titre: p.titre, n: p.dans_jours }),
    } : {
      en_cours: t('« {titre} » est en location en ce moment.', { titre: p.titre }),
      auj: t("« {titre} » part en location aujourd'hui. Prépare-le !", { titre: p.titre }),
      demain: t('« {titre} » part en location demain. Prépare-le !', { titre: p.titre }),
      bientot: t('« {titre} » part en location dans {n} jours.', { titre: p.titre, n: p.dans_jours }),
    }
    return { texte: textes[quand], lien: '/reservations', bouton: t('Voir') }
  }
  if (r?.demandes_recues) return {
    texte: r.demandes_recues > 1 ? t('Tu as {n} demandes à accepter ou refuser. Les gens attendent ta réponse !', { n: r.demandes_recues })
      : t("Quelqu'un attend ta réponse pour une demande de location."),
    lien: '/reservations?vue=recues', bouton: t('Répondre'),
  }
  if (r?.messages_non_lus) return {
    texte: r.messages_non_lus > 1 ? t("{n} messages non lus t'attendent.", { n: r.messages_non_lus }) : t("Un message non lu t'attend."),
    lien: '/messages', bouton: t('Lire'),
  }
  if (r?.nouveaux_pres) return {
    texte: r.nouveaux_pres > 1 ? t('{n} nouveaux objets à {ville} cette semaine. Je te les montre ?', { n: r.nouveaux_pres, ville: r.ville })
      : t('Un nouvel objet à {ville} cette semaine. Je te le montre ?', { ville: r.ville }),
    lien: `/annonces?ville=${encodeURIComponent(r.ville)}`, bouton: t('Montre-moi'),
  }
  return {
    texte: origine === 'inscription'
      ? t('Bienvenue ! Dis-moi ce que tu cherches, ou essaie « Je veux la sono samedi » : je peux réserver pour toi.')
      : t('Content de te revoir ! Je peux réserver pour toi : essaie « Je veux la sono samedi ».'),
    chat: true, bouton: t('Essayer'),
  }
}

export default function Assistant() {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const present = Boolean(user) && !CACHE_SUR.includes(pathname) // Zven n'apparaît qu'une fois connecté
  const [memo] = useState(lire)
  const [ouvert, setOuvert] = useState(false)
  const [survol, setSurvol] = useState(false)
  const [messages, setMessages] = useState(memo?.messages || [])
  const [suggestions, setSuggestions] = useState(memo?.suggestions || DEPART)
  const [saisie, setSaisie] = useState('')
  const [envoi, setEnvoi] = useState(false)
  const [accueil, setAccueil] = useState(null) // phrase de bienvenue après la connexion
  const [origineAccueil, setOrigineAccueil] = useState(() => bienvenueEnAttente('zven'))
  const navigate = useNavigate()
  const bouton = useFlotte(ouvert || !!accueil, present) // il reste dans son coin le temps de parler
  const mascotte = useRef(null)
  const fil = useRef(null)
  const champ = useRef(null)
  const t = useT()
  const langue = useLangue()
  const { eclair, reagir, sommeil } = useMascotte(t('Oh ! Je faisais une petite sieste.'))
  const regard = useRegard(bouton, null)

  // dictée : le texte s'écrit pendant qu'on parle, et part tout seul à la fin de la phrase
  const dictee = useDictee({ fr: 'fr-FR', en: 'en-US', ar: 'ar-TN' }[langue] || 'fr-FR', (texte, fini) => {
    setSaisie(texte)
    if (fini && texte.trim()) envoyer(texte)
  })

  useEffect(() => { ecrire({ messages: messages.slice(-30), suggestions }) }, [messages, suggestions])

  // ---- bienvenue : Zven arrive avec une phrase utile, une fois par connexion ----
  useEffect(() => {
    const maj = () => setOrigineAccueil(bienvenueEnAttente('zven'))
    window.addEventListener(EVT_BIENVENUE, maj)
    return () => window.removeEventListener(EVT_BIENVENUE, maj)
  }, [])
  useEffect(() => {
    if (!user || !origineAccueil || !present || ouvert) return undefined
    let fini = false
    const id = window.setTimeout(() => {
      chargerResume().catch(() => null).then((r) => {
        if (fini) return
        bienvenueVue('zven')
        setOrigineAccueil(null)
        setAccueil(phraseAccueil(r, origineAccueil, t))
        mascotte.current?.poke('bounce')
        reagir({ state: 'happy', face: 'starry-eyed' }, 2400)
      })
    }, 1900) // après la porte et le bandeau
    return () => { fini = true; window.clearTimeout(id) }
  }, [user, origineAccueil, present, ouvert]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { // la bulle se range toute seule
    if (!accueil) return undefined
    const id = window.setTimeout(() => setAccueil(null), 12000)
    return () => window.clearTimeout(id)
  }, [accueil])
  const agirAccueil = () => {
    const a = accueil
    setAccueil(null)
    if (a.chat) { setOuvert(true); setSaisie(t('Je veux la sono samedi')) } else navigate(a.lien)
  }
  useEffect(() => { mascotte.current?.poke('nod') }, [pathname]) // petit signe à chaque nouvelle page
  useEffect(() => { // le fil descend au dernier message
    if (fil.current) fil.current.scrollTop = fil.current.scrollHeight
  }, [messages, envoi, ouvert])
  useEffect(() => {
    if (!ouvert) return undefined
    champ.current?.focus()
    const echap = (e) => { if (e.key === 'Escape') setOuvert(false) }
    document.addEventListener('keydown', echap)
    return () => document.removeEventListener('keydown', echap)
  }, [ouvert])

  if (!present) return null

  const basculer = () => {
    setAccueil(null)
    if (!ouvert) { mascotte.current?.poke('bounce'); reagir({ state: 'happy' }, 1200) }
    setOuvert((o) => !o)
  }

  async function envoyer(texte) {
    const message = texte.trim()
    if (!message || envoi) return
    const historique = messages.map((m) => ({ role: m.role === 'user' ? 'user' : 'zven', texte: m.texte }))
    setMessages((l) => [...l, { role: 'user', texte: message }])
    setSaisie('')
    setEnvoi(true)
    try {
      const r = await api('/ia/assistant/', { method: 'POST', body: { message, historique, page: pathname } })
      setMessages((l) => [...l, { role: 'zven', texte: r.reponse, annonces: r.annonces || [], reservation: r.reservation || null }])
      if (r.suggestions?.length) setSuggestions(r.suggestions)
      mascotte.current?.poke('nod')
      reagir(r.annonces?.length || r.reservation?.disponible ? { state: 'happy', face: 'starry-eyed' } : { state: 'suivre' }, 1600)
    } catch (err) {
      const texteErreur = err.status === 429
        ? t('Tu m\'as posé beaucoup de questions ! Fais une petite pause et réessaie dans un moment.')
        : t('Oups, je n\'arrive pas à joindre le serveur. Réessaie dans un instant.')
      setMessages((l) => [...l, { role: 'zven', texte: texteErreur }])
      reagir({ state: 'sad', face: 'teary' }, 2200)
    } finally { setEnvoi(false) }
  }

  // état de la carte de réservation d'un message (envoyée…), gardé avec la discussion
  const majMessage = (i, patch) => setMessages((l) => l.map((m, k) => (k === i ? { ...m, ...patch } : m)))
  const demandeEnvoyee = (i, etat) => {
    majMessage(i, { etatResa: etat })
    mascotte.current?.poke('bounce')
    reagir({ state: 'celebrate', face: 'heart-eyes' }, 2200)
  }

  const recommencer = () => { setMessages([]); setSuggestions(DEPART); champ.current?.focus() }

  let etat = 'suivre'
  let visage
  if (envoi) etat = 'thinking'
  else if (eclair) { etat = eclair.state; visage = eclair.face }
  else if (sommeil === 2 && !ouvert) etat = 'sleeping'
  else if (sommeil === 1 && !ouvert) etat = 'drowsy'
  else if (ouvert) etat = 'ecoute'
  else if (survol) etat = 'happy'

  return (
    <>
      {ouvert && (
        <section className="zven" role="dialog" aria-label={t('Discussion avec {nom}, l\'assistant RENTILI', { nom: NOM })}>
          <header className="zven-tete">
            <span className="zven-pastille" aria-hidden="true" />
            <div className="zven-titre"><b>{NOM}</b><span className="muted small">{t('Assistant RENTILI')}</span></div>
            {messages.length > 0 && <button type="button" className="zven-lien" onClick={recommencer}>{t('Nouvelle discussion')}</button>}
            <button type="button" className="zven-fermer" onClick={() => setOuvert(false)} aria-label={t('Fermer la discussion')}>
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
            </button>
          </header>

          <div className="zven-fil" ref={fil} aria-live="polite">
            <div className="zven-msg lui">{conseil(pathname, t)}</div>
            {messages.map((m, i) => (
              <div key={i} dir="auto" className={`zven-msg ${m.role === 'user' ? 'moi' : 'lui'}`}>
                {m.texte}
                {m.annonces?.length > 0 && (
                  <div className="zven-annonces">
                    {m.annonces.map((a) => (
                      <Link key={a.id} to={`/annonces/${a.id}`} className="zven-annonce" onClick={() => setOuvert(false)}>
                        {a.photos?.[0] ? <img src={a.photos[0].image} alt="" /> : <span className="zven-vide" />}
                        <span><b>{a.titre}</b><span className="muted">{a.ville} · {Number(a.prix_jour).toFixed(0)} DT / jour</span></span>
                      </Link>
                    ))}
                  </div>
                )}
                {m.reservation && (
                  <ZvenReservation resa={m.reservation} etat={m.etatResa} langue={infosLangue(langue).locale} onEtat={(e) => demandeEnvoyee(i, e)} onFermer={() => setOuvert(false)} />
                )}
              </div>
            ))}
            {envoi && <div className="zven-msg lui zven-ecrit" role="status" aria-label={t('{nom} écrit', { nom: NOM })}><span /><span /><span /></div>}
          </div>

          {!envoi && suggestions.length > 0 && (
            <div className="zven-suggestions">
              {suggestions.map((s) => <button key={s} type="button" onClick={() => envoyer(langue === 'en' ? t(s) : s)}>{t(s)}</button>)}
            </div>
          )}

          <form className="zven-saisie" onSubmit={(e) => { e.preventDefault(); envoyer(saisie) }}>
            <input ref={champ} value={saisie} onChange={(e) => setSaisie(e.target.value)} maxLength={500}
              placeholder={user ? t('Écris à {nom}…', { nom: NOM }) : t('Pose ta question…')} aria-label={t('Message pour {nom}', { nom: NOM })} />
            {dicteePossible && (
              <button type="button" className={`zven-micro${dictee.ecoute ? ' ecoute' : ''}`} onClick={dictee.ecoute ? dictee.arreter : dictee.demarrer}
                aria-pressed={dictee.ecoute} aria-label={dictee.ecoute ? t('Arrêter la dictée') : t('Parler à {nom}', { nom: NOM })}>
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
                </svg>
              </button>
            )}
            <button type="submit" disabled={!saisie.trim() || envoi} aria-label={t('Envoyer')}>
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
            </button>
          </form>
        </section>
      )}

      {accueil && !ouvert && present && (
        <div className="zven-accueil" role="status" dir="auto">
          <p>{accueil.texte}</p>
          <div className="zven-accueil-actions">
            <button type="button" className="zven-accueil-oui" onClick={agirAccueil}>{accueil.bouton}</button>
            <button type="button" className="zven-accueil-non" onClick={() => setAccueil(null)}>{t('Plus tard')}</button>
          </div>
        </div>
      )}

      <button
        type="button"
        ref={bouton}
        className={`zven-bouton${ouvert ? ' ouvert' : ''}${accueil ? ' parle' : ''}`}
        data-curseur-discret
        onClick={basculer}
        onMouseEnter={() => setSurvol(true)}
        onMouseLeave={() => setSurvol(false)}
        aria-expanded={ouvert}
        aria-label={ouvert ? t('Fermer la discussion avec {nom}', { nom: NOM }) : t('Discuter avec {nom}', { nom: NOM })}
      >
        <Mascotte ref={mascotte} state={etat} face={visage} lookAt={regard} library={LIBRARY} size={58} ariaLabel={NOM} />
      </button>
    </>
  )
}
