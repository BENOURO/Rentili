import { forwardRef, useRef } from 'react'
import Kirby, { KIRBY_LIBRARY } from './Kirby'
import useRegard from './useRegard'
import { useTheme } from './theme'
import { useT } from '../i18n'
import fondNuitDefaut from '../assets/fond-nuit.webp'
import './KirbyAside.css'

/**
 * Panneau gauche des pages d'inscription et de connexion : la mascotte et ce qu'elle dit.
 * `humeur` = { state, face, lookAt, message } calculé par la page selon ce que fait le visiteur ;
 * `lookAt` n'est donné que pour imposer un regard (tête détournée…), sinon le regard suit le curseur ou le champ actif.
 * Par défaut Kirby (inscription) ; la connexion passe Cloudee dans `avatar`.
 * `fond` : une image plein cadre derrière la mascotte (voilée pour que le texte blanc reste lisible).
 * `fondSombre` : l'image est déjà sombre (dégradé Limora de la connexion) : voile beaucoup plus léger.
 * `fondNuit` : l'image utilisée en mode sombre (par défaut le ciel de lune et d'étoiles) ; `null` pour garder `fond`.
 * `vif` : l'image en pleines couleurs, sans voile, dans une carte arrondie ; la mascotte et sa bulle seules (pas de texte blanc par-dessus).
 */
const KirbyAside = forwardRef(function KirbyAside({ humeur, avatar: Mascotte = Kirby, library = KIRBY_LIBRARY, nom = 'Kirby', titre, texte, fond, fondNuit = fondNuitDefaut, fondSombre = false, vif = false }, ref) {
  const scene = useRef(null)
  const t = useT()
  const nuit = useTheme() === 'dark' && fond && fondNuit
  const image = nuit ? fondNuit : fond
  const regard = useRegard(scene, humeur.lookAt)
  return (
    <aside className={`auth-side kirby-side${image ? ' avec-fond' : ''}${fondSombre || nuit ? ' sombre' : ''}${vif ? ' vif' : ''}${nuit ? ' nuit' : ''}`} style={image ? { '--fond': `url(${image})` } : undefined}>
      {nuit && <span className="kirby-etoiles" aria-hidden="true" />}
      <div className="kirby-scene" ref={scene}>
        {/* halo doux derrière la mascotte : respire lentement, s'illumine quand le formulaire réussit */}
        <span className={`kirby-halo${humeur.state === 'celebrate' ? ' eclat' : ''}`} aria-hidden="true" />
        <Mascotte
          ref={ref}
          state={humeur.state}
          face={humeur.face}
          lookAt={regard}
          library={library}
          size={vif ? 320 : 260}
          ariaLabel={t('{nom}, la mascotte de RENTILI', { nom })}
        />
        <span className="kirby-ombre" aria-hidden="true" />
      </div>
      <p className="kirby-bulle" aria-live="polite">{humeur.message}</p>
      {!vif && <div className="kirby-texte">
        <h2>{titre || t('Un seul compte pour louer et proposer des objets.')}</h2>
        <p>{texte || t('Empruntez près de chez vous plutôt que d\'acheter, et rentabilisez les objets qui dorment chez vous. Votre profil public rassure les autres membres ; vos coordonnées restent privées.')}</p>
      </div>}
    </aside>
  )
})

export default KirbyAside
