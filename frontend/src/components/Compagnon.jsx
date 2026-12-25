import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { useT } from '../i18n'
import Cloudee, { CLOUDEE_LIBRARY } from './Cloudee'
import Kirby, { KIRBY_LIBRARY } from './Kirby'
import { EVT_MASCOTTE } from './evenements'
import useMascotte from './useMascotte'
import './Compagnon.css'

const SANS = ['/', '/connexion', '/inscription', '/mot-de-passe-oublie'] // pages qui ont déjà leur propre mise en scène

/**
 * Cloudee surgit du bas de l'écran quand il se passe quelque chose (demande acceptée, refusée, message, badge…),
 * dit un mot, et repart. Pour les grandes joies, Kirby le rejoint. Le reste du temps, la page est à vous.
 */
export default function Compagnon() {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const t = useT()
  const cloudee = useRef(null)
  const kirby = useRef(null)
  const { eclair, reagir } = useMascotte(t('Oh ! Je suis réveillé.'))

  useEffect(() => {
    const surReaction = (e) => {
      const { ms, ...humeur } = e.detail || {}
      reagir(humeur, ms || (humeur.state === 'celebrate' ? 3200 : 2800))
      if (humeur.state === 'celebrate') window.setTimeout(() => kirby.current?.poke?.('nod'), 300)
      else cloudee.current?.poke?.('nod')
    }
    window.addEventListener(EVT_MASCOTTE, surReaction)
    return () => window.removeEventListener(EVT_MASCOTTE, surReaction)
  }, [reagir])

  // rien à dire (ou simplement réveillé par la souris) : il reste caché
  if (!user || !eclair || eclair.state === 'waking' || SANS.includes(pathname) || pathname.startsWith('/reinitialiser') || pathname.startsWith('/verifier-email')) return null

  const humeur = eclair
  const fete = eclair.state === 'celebrate'
  // en petit, le clip « celebrate » fait tourner les personnages sur eux-mêmes (on ne voit plus leur visage) :
  // on garde la pose joyeuse, et c'est le compagnon entier qui saute
  const etat = fete ? 'happy' : humeur.state

  return (
    <div className={`compagnon${fete ? ' fete' : ''}`} aria-live="polite">
      {humeur.message && <p className="compagnon-bulle" key={humeur.message}>{humeur.message}</p>}
      <div className="compagnon-scene">
        {fete && (
          <span className="compagnon-kirby">
            <Kirby ref={kirby} library={KIRBY_LIBRARY} size={92} state="happy" face="heart-eyes" ariaLabel="Kirby" />
          </span>
        )}
        <Cloudee ref={cloudee} library={CLOUDEE_LIBRARY} size={104} state={etat} face={humeur.face} ariaLabel={t('Cloudee, votre compagnon')} />
      </div>
    </div>
  )
}
