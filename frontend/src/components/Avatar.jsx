import { porteMembre, styleCouleur } from './porte/couleurs'

/** Le visage d'un membre (sa photo, sinon ses initiales), toujours sur la couleur de sa porte. */
export default function Avatar({ user, size = '' }) {
  return (
    <span className={`avatar ${size}`} style={user?.id ? styleCouleur(porteMembre(user.id).couleur) : undefined}>
      {user?.avatar ? <img src={user.avatar} alt="" /> : user?.initials}
    </span>
  )
}
