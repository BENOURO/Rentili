import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import MemberCard from './users/MemberCard'

export default function HomePage() {
  const { user } = useAuth()
  const [members, setMembers] = useState({ count: 0, results: [] })
  useEffect(() => { api('/users/').then(setMembers).catch(() => {}) }, [])

  return (
    <>
      <section className="hero">
        <div className="hero-deco" />
        <div className="wrap">
          <p className="eyebrow">Module « Gestion des utilisateurs »</p>
          <h1>Un compte pour <em>louer</em><br />et proposer des objets.</h1>
          <p className="lead">Inscription, connexion sécurisée, profil et profil public : la base de confiance de RENTILI,
            la plateforme tunisienne de location d'objets entre particuliers.</p>
          <div className="row">
            {user ? (
              <><Link className="btn" to="/profil">Voir mon profil</Link><Link className="btn ghost" to="/avis">Voir les avis</Link></>
            ) : (
              <><Link className="btn" to="/inscription">Créer un compte</Link><Link className="btn ghost" to="/connexion">Se connecter</Link></>
            )}
          </div>
          <div className="hero-stats">
            <div><b>{members.count}</b>membres</div><div><b>1</b>compte pour louer et proposer</div><div><b>0 DT</b>d'inscription</div>
          </div>
        </div>
      </section>
      
    </>
  )
}
