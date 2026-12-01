import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { createAvatar } from '@bible-strong/avatar-react'
import { api } from '../api/client'
import ZvenReservation from './ZvenReservation'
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
const CACHE_SUR = ['/', '/inscription', '/connexion'] // accueil : Rami y joue déjà le guide
const CLE = 'rentili-zven' // la discussion survit au changement de page (sessionStorage)
const TAILLE = 76 // diamètre de la bulle de Zven
const ECART = { x: 64, y: 56 } // où il flotte par rapport au curseur
const PROCHE = 140 // la souris s'approche : il s'arrête pour qu'on puisse le cliquer
const REPOS_MS = 3500 // souris immobile : il rentre dans son coin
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
      if (dockeRef.current || souris.t === 0 || now - souris.t > REPOS_MS) cible = coin()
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

export default function Assistant() {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const present = !CACHE_SUR.includes(pathname)
  const [memo] = useState(lire)
  const [ouvert, setOuvert] = useState(false)
  const [survol, setSurvol] = useState(false)
  const [messages, setMessages] = useState(memo?.messages || [])
  const [suggestions, setSuggestions] = useState(memo?.suggestions || DEPART)
  const [saisie, setSaisie] = useState('')
  const [envoi, setEnvoi] = useState(false)
  const bouton = useFlotte(ouvert, present)
  const mascotte = useRef(null)
  const fil = useRef(null)
  const champ = useRef(null)
  const t = useT()
  const langue = useLangue()
  const { eclair, reagir, sommeil } = useMascotte(t('Oh ! Je faisais une petite sieste.'))
  const regard = useRegard(bouton, null)

  useEffect(() => { ecrire({ messages: messages.slice(-30), suggestions }) }, [messages, suggestions])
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
            <button type="submit" disabled={!saisie.trim() || envoi} aria-label={t('Envoyer')}>
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        ref={bouton}
        className={`zven-bouton${ouvert ? ' ouvert' : ''}`}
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
