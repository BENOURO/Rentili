import { useEffect, useState } from 'react'
import BadgeVerifie from '../../components/BadgeVerifie'
import { Link, useParams } from 'react-router-dom'
import { api } from '../../api/client'
import { useAuth } from '../../auth/AuthContext'
import Avatar from '../../components/Avatar'
import Porte from '../../components/porte/Porte'
import { porteMembre } from '../../components/porte/couleurs'
import { useLocale, useT } from '../../i18n'
import SignalerButton from '../../avance/SignalerButton'
import '../../avance/avance.css'
import './profil.css'

/** US05 — Profil public : prénom + initiale, ville, ancienneté, présentation. Jamais l'email ni le téléphone. */
export default function PublicProfilePage() {
  const { id } = useParams()
  const { user } = useAuth()
  const [member, setMember] = useState(null)
  const [missing, setMissing] = useState(false)
  const [ouverte, setOuverte] = useState(false)
  const t = useT()
  const locale = useLocale()

  useEffect(() => {
    api(`/users/${id}/`).then((m) => { setMember(m); window.setTimeout(() => setOuverte(true), 350) }).catch(() => setMissing(true))
  }, [id])

  if (missing) return <div className="wrap page"><div className="empty"><h3>Ce profil n'existe pas ou a été supprimé.</h3><Link className="btn" to="/membres">Voir les membres</Link></div></div>
  if (!member) return <div className="wrap page muted">Chargement…</div>
  const isMe = user && user.id === member.id

  return (
    <>
      <header className="profil-tete moment-jour">
        <span className="ciel" aria-hidden="true"><i className="astre" /></span>
        <div className="wrap">
          <Porte {...porteMembre(member.id)} heurtoirs ouverte={ouverte} className="profil-porte"><span className="chez-lui"><Avatar user={member} size="lg" /></span></Porte>
          <div className="profil-mot">
            <h1>{member.display_name}</h1>
            <p className="profil-lieu">{member.city && <span>{member.city}</span>}<span>{t('Membre depuis {date}', { date: new Date(member.date_joined).toLocaleDateString(locale, { month: 'long', year: 'numeric' }) })}</span>{member.verifie && <BadgeVerifie />}</p>
          </div>
        </div>
      </header>
      <div className="wrap page">
        {isMe && <div className="alert info">{t('Voici comment les autres membres voient votre profil.')}</div>}
        <h2>{t('Présentation')}</h2>
        {member.bio ? <p className="pre">{member.bio}</p> : <p className="muted">{t("{nom} n'a pas encore écrit de présentation.", { nom: member.first_name })}</p>}
        <div className="row between" style={{ marginTop: 40 }}>
          <Link className="btn ghost" to="/avis">{t('Consulter les avis de la communauté')}</Link>
          {!isMe && <SignalerButton type="UTILISATEUR" id={member.id} label={t('Signaler ce membre')} />}
        </div>
      </div>
    </>
  )
}
