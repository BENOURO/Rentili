import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { useT } from '../i18n'
import Cloudee, { CLOUDEE_LIBRARY } from './Cloudee'
import Kirby, { KIRBY_LIBRARY } from './Kirby'
import { EVT_MASCOTTE } from './evenements'
import useMascotte from './useMascotte'
import './Compagnon.css'

const CLE = 'rentili.compagnon'
const SANS = ['/', '/connexion', '/inscription', '/mot-de-passe-oublie'] // pages qui ont déjà leur propre mise en scène

/**
 * Cloudee tient compagnie dans un coin une fois connecté : il réagit à ce qui se passe (demande acceptée, refusée,
 * favori, message, badge…), somnole puis s'endort si on ne fait rien. Pour les grandes joies, Kirby le rejoint.
 * On peut le ranger (petit onglet pour le rappeler). Sur téléphone, il n'apparaît que le temps d'une réaction.
 */
export default function Compagnon() {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const t = useT()
  const cloudee = useRef(null)
  const kirby = useRef(null)
  const { eclair, reagir, sommeil } = useMascotte(t('Oh ! Je suis réveillé.'))
  const [range, setRange] = useState(() => { try { return localStorage.getItem(CLE) === 'range' } catch { return false } })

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

  if (!user || SANS.includes(pathname) || pathname.startsWith('/reinitialiser') || pathname.startsWith('/verifier-email')) return null

  const ranger = (oui) => {
    setRange(oui)
    try { localStorage.setItem(CLE, oui ? 'range' : 'visible') } catch { /* ignoré */ }
  }

  let humeur = { state: 'suivre' }
  if (eclair) humeur = eclair
  else if (sommeil === 2) humeur = { state: 'sleeping', message: 'Zzz…' }
  else if (sommeil === 1) humeur = { state: 'drowsy' }
  const fete = eclair?.state === 'celebrate'
  // en petit, le clip « celebrate » fait tourner les personnages sur eux-mêmes (on ne voit plus leur visage) :
  // on garde la pose joyeuse, et c'est le compagnon entier qui saute
  const etat = fete ? 'happy' : humeur.state

  if (range && !eclair) {
    return <button type="button" className="compagnon-onglet" onClick={() => ranger(false)} aria-label={t('Rappeler Cloudee')} title={t('Rappeler Cloudee')}>☁️</button>
  }
  return (
    <div className={`compagnon${eclair ? ' reagit' : ''}${fete ? ' fete' : ''}${sommeil === 2 && !eclair ? ' dort' : ''}`} aria-live="polite">
      {humeur.message && <p className="compagnon-bulle" key={humeur.message}>{humeur.message}</p>}
      <div className="compagnon-scene">
        {fete && (
          <span className="compagnon-kirby">
            <Kirby ref={kirby} library={KIRBY_LIBRARY} size={92} state="happy" face="heart-eyes" ariaLabel="Kirby" />
          </span>
        )}
        <Cloudee ref={cloudee} library={CLOUDEE_LIBRARY} size={104} state={etat} face={humeur.face} ariaLabel={t('Cloudee, votre compagnon')} />
      </div>
      {!eclair && <button type="button" className="compagnon-ranger" onClick={() => ranger(true)} aria-label={t('Ranger Cloudee')} title={t('Ranger Cloudee')}>×</button>}
    </div>
  )
}
