import { Link } from 'react-router-dom'
import BadgeVerifie from '../../components/BadgeVerifie'
import Avatar from '../../components/Avatar'
import Porte from '../../components/porte/Porte'
import { porteMembre } from '../../components/porte/couleurs'
import { useLocale, useT } from '../../i18n'
import './profil.css'

/** Un membre : sa porte (toujours la même couleur et les mêmes clous), son visage à la fenêtre, son nom sur le mur. */
export default function MemberCard({ member }) {
  const t = useT()
  const locale = useLocale()
  const depuis = new Date(member.date_joined).toLocaleDateString(locale, { month: 'long', year: 'numeric' })
  return (
    <Link className="membre-porte" to={`/membres/${member.id}`}>
      <span className="membre-seuil">
        <Porte {...porteMembre(member.id)} />
        <Avatar user={member} />
      </span>
      <span className="membre-texte">
        <b>{member.display_name}{member.verifie && <> <BadgeVerifie court /></>}</b>
        <span>{member.city || t('Ville non renseignée')}</span>
        <small>{t('Membre depuis {date}', { date: depuis })}</small>
      </span>
    </Link>
  )
}
