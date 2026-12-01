import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import './Guide.css'

/*
 * Rami, le guide de la page d'accueil.
 * La vidéo est une rotation de la tête de gauche à droite : on n'en lit jamais le son ni la lecture,
 * on choisit l'image qui correspond à la position horizontale de la souris (ou du doigt).
 * Si ta vidéo tourne dans l'autre sens, passe INVERSER à true.
 */
const SOURCES = [
  '/guide.mp4', // copie locale dans frontend/public (marche sans internet)
  'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260826_041744_63efcd78-bf7d-4039-99e2-2461e8a61903.mp4',
]
const INVERSER = false
const DOUCEUR = 0.12 // 0 = immobile, 1 = colle au curseur sans lissage

const ACCUEIL = "Salut ! Moi c'est Rami. Dis-moi ce que tu cherches, je te montre le chemin."
const CHOIX = [
  { id: 'louer', label: 'Je veux louer', to: '/annonces', lien: 'Voir les objets',
    texte: "Choisis l'objet, tes dates, et envoie la demande. Tu ne paies rien tant que le propriétaire n'a pas accepté." },
  { id: 'proposer', label: 'Je veux proposer un objet', to: '/annonces/publier', lien: 'Publier une annonce',
    texte: 'Ta tente dort au placard ? Publie-la avec un prix par jour et une caution. Tu acceptes ou refuses chaque demande.' },
  { id: 'confiance', label: 'Comment faire confiance ?', to: '/membres', lien: 'Voir les membres',
    texte: 'Chaque membre a un profil avec sa ville et les avis laissés après chaque location. Ton téléphone reste privé.' },
]

const REDUIT = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Texte tapé lettre par lettre. Remonté (key) à chaque nouveau texte, donc il repart de zéro tout seul. */
function Machine({ texte, vitesse = 32 }) {
  const [n, setN] = useState(REDUIT ? texte.length : 0)
  useEffect(() => {
    if (REDUIT) return undefined
    const t = window.setInterval(() => setN((k) => (k >= texte.length ? k : k + 1)), vitesse)
    return () => window.clearInterval(t)
  }, [texte, vitesse])
  const fini = n >= texte.length
  return (
    <>
      {texte.slice(0, n)}
      {!fini && <span className="guide-curseur" aria-hidden="true" />}
    </>
  )
}

/** La vidéo en fond plein écran, dont l'image suit le curseur. Appelle onEchec si aucune source ne se charge. */
export function GuideVideo({ onEchec }) {
  const video = useRef(null)
  const cible = useRef(0.5) // 0 = tout à gauche, 1 = tout à droite
  const actuel = useRef(0.5)
  const enCours = useRef(false)

  useEffect(() => {
    const v = video.current
    if (!v) return undefined
    const viser = (x) => {
      const r = Math.min(1, Math.max(0, x / (window.innerWidth || 1)))
      cible.current = INVERSER ? 1 - r : r
    }
    const souris = (e) => viser(e.clientX)
    const doigt = (e) => { if (e.touches[0]) viser(e.touches[0].clientX) }
    const fini = () => { enCours.current = false }
    v.addEventListener('seeked', fini)
    if (!REDUIT) {
      window.addEventListener('mousemove', souris, { passive: true })
      window.addEventListener('touchmove', doigt, { passive: true })
    }

    let raf = 0
    const boucle = () => {
      actuel.current += (cible.current - actuel.current) * DOUCEUR
      const d = v.duration
      if (Number.isFinite(d) && d > 0 && !enCours.current) {
        const t = Math.min(d - 0.05, actuel.current * d)
        if (Math.abs(v.currentTime - t) > 0.01) { enCours.current = true; v.currentTime = t }
      }
      raf = window.requestAnimationFrame(boucle)
    }
    raf = window.requestAnimationFrame(boucle)
    return () => {
      window.cancelAnimationFrame(raf)
      window.removeEventListener('mousemove', souris)
      window.removeEventListener('touchmove', doigt)
      v.removeEventListener('seeked', fini)
    }
  }, [])

  return (
    <div className="guide-fond" aria-hidden="true">
      <video ref={video} muted playsInline preload="auto" className="guide-video">
        {SOURCES.map((s, i) => (
          <source key={s} src={s} type="video/mp4" onError={i === SOURCES.length - 1 ? onEchec : undefined} />
        ))}
      </video>
      <div className="guide-voile" />
    </div>
  )
}

/** La bulle de Rami avec ses trois questions. */
export function GuideBulle() {
  const [choix, setChoix] = useState(null)
  const courant = CHOIX.find((c) => c.id === choix)
  const texte = courant ? courant.texte : ACCUEIL

  return (
    <div className="guide-bulle">
      <span className="guide-nom">Rami, ton guide RENTILI</span>
      <p className="guide-texte" aria-live="polite">
        <Machine key={texte} texte={texte} />
      </p>
      <div className="guide-choix">
        {CHOIX.map((c) => (
          <button key={c.id} type="button" className={c.id === choix ? 'on' : ''} aria-pressed={c.id === choix} onClick={() => setChoix(c.id)}>
            {c.label}
          </button>
        ))}
      </div>
      {courant && <Link className="guide-lien" to={courant.to}>{courant.lien} →</Link>}
    </div>
  )
}
