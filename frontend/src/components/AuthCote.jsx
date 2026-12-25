import { forwardRef, useRef } from 'react'
import useRegard from './useRegard'
import Porte from './porte/Porte'
import { useT } from '../i18n'
import './auth.css'

/**
 * À côté du formulaire : une porte dans un mur de couleur, et la mascotte sur le pas de la porte.
 * La porte joue avec le formulaire : elle se ferme pendant qu'on tape le mot de passe (personne ne regarde),
 * s'entrouvre si on l'affiche, claque sur une erreur, et s'ouvre en grand quand c'est gagné.
 * `humeur` = { state, face, lookAt, message } : calculée par la page. `mur` : 'ocre' ou 'vert'.
 */
const OUVERTURES = { shy: 'fermee', sleeping: 'fermee', suspicious: 'entrouverte', angry: 'claque', drowsy: 'entrouverte', celebrate: 'grande' }

const AuthCote = forwardRef(function AuthCote({ humeur, avatar: Mascotte, library, nom = '', mur = 'ocre', couleur = 'bleu', graine = 3 }, ref) {
  const scene = useRef(null)
  const t = useT()
  const regard = useRegard(scene, humeur.lookAt)
  const porte = Mascotte ? OUVERTURES[humeur.state] || 'ouverte' : 'fermee'
  return (
    <aside className={`auth-cote mur-${mur} porte-${porte}`}>
      <p className="auth-bulle" aria-live="polite" key={humeur.message}>{humeur.message}</p>
      <Porte couleur={couleur} graine={graine} heurtoirs className="auth-porte">
        <span className="auth-mascotte" ref={scene}>
          {Mascotte && <Mascotte ref={ref} state={humeur.state} face={humeur.face} lookAt={regard} library={library} size={250} ariaLabel={t('{nom}, la mascotte de RENTILI', { nom })} />}
        </span>
      </Porte>
    </aside>
  )
})

export default AuthCote
