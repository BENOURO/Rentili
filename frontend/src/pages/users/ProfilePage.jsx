import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api/client'
import { useAuth } from '../../auth/AuthContext'
import Avatar from '../../components/Avatar'
import { useTheme } from '../../components/theme'
import { useToast } from '../../components/Toast'
import { jouerBadge } from '../../components/son'
import { reagirMascotte } from '../../components/evenements'
import useCompteur from '../../components/useCompteur'
import { useLocale, useT } from '../../i18n'
import fondNuit from '../../assets/fond-nuit.webp'
import '../../avance/avance.css'
import './profil.css'

/** Moment de la journée : la bannière du profil change de lumière (matin, journée, soir, nuit). */
function momentDuJour(heure, sombre) {
  if (sombre || heure >= 21 || heure < 6) return 'nuit'
  if (heure < 11) return 'matin'
  if (heure < 17) return 'jour'
  return 'soir'
}
const SALUTS = { matin: 'Bonjour', jour: 'Bonjour', soir: 'Bonsoir', nuit: 'Bonne nuit' }

/** Une case de chiffre qui monte de 0 jusqu'à sa valeur. */
function Chiffre({ valeur, libelle, decimales = 0, suffixe = '', delai = 0, icone }) {
  const v = useCompteur(valeur ?? 0, 1200, delai)
  const locale = useLocale()
  return (
    <div className="chiffre">
      <span className="chiffre-ico" aria-hidden="true">{icone}</span>
      <b>{valeur == null ? '—' : v.toLocaleString(locale, { minimumFractionDigits: decimales, maximumFractionDigits: decimales })}{valeur != null && suffixe}</b>
      <span>{libelle}</span>
    </div>
  )
}

/** Anneau « profil complet à N % » qui se remplit, et ce qu'il reste à faire. */
function Anneau({ pct, etapes }) {
  const t = useT()
  const [rempli, setRempli] = useState(0)
  useEffect(() => { const id = requestAnimationFrame(() => requestAnimationFrame(() => setRempli(pct))); return () => cancelAnimationFrame(id) }, [pct])
  const affiche = useCompteur(pct, 1300)
  const reste = etapes.filter((e) => !e.fait)
  const lien = (cle) => (cle === 'preferences' ? '/profil/preferences' : '/profil/modifier')
  return (
    <div className="card profil-anneau">
      <div className="anneau" role="img" aria-label={t('Profil complet à {n} %', { n: pct })}>
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <circle className="anneau-fond" cx="60" cy="60" r="50" pathLength="100" />
          <circle className={`anneau-plein${pct === 100 ? ' complet' : ''}`} cx="60" cy="60" r="50" pathLength="100" style={{ strokeDashoffset: 100 - rempli }} />
        </svg>
        <span><b>{Math.round(affiche)}%</b><small>{t('complet')}</small></span>
      </div>
      <div className="grow">
        <h3>{pct === 100 ? t('Profil complet, bravo !') : t('Complétez votre profil')}</h3>
        {reste.length === 0
          ? <p className="muted small" style={{ margin: 0 }}>{t('Les autres membres vous font davantage confiance.')}</p>
          : <ul className="etapes">{reste.map((e) => <li key={e.cle}><Link to={lien(e.cle)}>{t(e.libelle)}</Link></li>)}</ul>}
      </div>
    </div>
  )
}

/** Courbe des gains des 6 derniers mois, qui se dessine. */
function CourbeGains({ mois, total }) {
  const t = useT()
  const locale = useLocale()
  const L = 520, H = 170, M = 18
  const max = Math.max(...mois.map((m) => m.total), 1)
  const pts = mois.map((m, i) => [M + (i * (L - 2 * M)) / (mois.length - 1), H - 22 - ((H - 44) * m.total) / max])
  const ligne = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
  const aire = `${ligne} L${pts.at(-1)[0]},${H - 22} L${pts[0][0]},${H - 22} Z`
  const nomMois = (iso) => new Date(`${iso}-01T12:00`).toLocaleDateString(locale, { month: 'short' })
  const total6 = useCompteur(total, 1200, 200)
  return (
    <div className="card profil-courbe">
      <div className="row between" style={{ alignItems: 'baseline' }}>
        <h3 style={{ margin: 0 }}>{t('Mes gains')}</h3>
        <span className="muted small">{t('6 derniers mois')} · <b className="ink">{Math.round(total6).toLocaleString(locale)} DT</b></span>
      </div>
      <svg viewBox={`0 0 ${L} ${H}`} className="courbe" role="img" aria-label={t('Gains par mois')}>
        <defs>
          <linearGradient id="degrade-gains" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="var(--terra)" stopOpacity=".32" />
            <stop offset="1" stopColor="var(--terra)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path className="courbe-aire" d={aire} fill="url(#degrade-gains)" />
        <path className="courbe-ligne" d={ligne} pathLength="1" />
        {pts.map(([x, y], i) => (
          <g key={mois[i].mois} className="courbe-point" style={{ animationDelay: `${0.25 + i * 0.16}s` }}>
            <circle cx={x} cy={y} r="4"><title>{`${nomMois(mois[i].mois)} : ${mois[i].total} DT`}</title></circle>
            <text x={x} y={H - 6} textAnchor="middle">{nomMois(mois[i].mois)}</text>
          </g>
        ))}
      </svg>
    </div>
  )
}

const ICONES_BADGES = {
  premiere_location: 'M12 2l2.9 6.9L22 9.6l-5.5 4.8L18 22l-6-3.6L6 22l1.5-7.6L2 9.6l7.1-.7z',
  cinq_locations: 'M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4',
  verifie: 'M12 2l7 3v6c0 5-3 8.5-7 11-4-2.5-7-6-7-11V5zM8.5 12l2.5 2.5 4.5-5',
  proprietaire: 'M3 11l9-7 9 7M5 10v10h14V10M10 20v-6h4v6',
  repond_vite: 'M13 2L4 14h7l-1 8 9-12h-7z',
  bien_note: 'M12 21s-7.5-4.6-9.3-9.2C1.4 8 3.4 4.5 7 4.5c2 0 3.6 1.1 5 2.9 1.4-1.8 3-2.9 5-2.9 3.6 0 5.6 3.5 4.3 6.8C19.5 16.4 12 21 12 21z',
}

/** Les badges : obtenus en couleur, à venir en gris avec leur progression. Un nouveau badge brille (et sonne). */
function Badges({ badges, userId }) {
  const t = useT()
  const notify = useToast()
  const [nouveaux, setNouveaux] = useState([])
  useEffect(() => {
    const cle = `rentili.badges.${userId}`
    let vus = null
    try { vus = JSON.parse(localStorage.getItem(cle) || 'null') } catch { vus = null }
    const obtenus = badges.filter((b) => b.obtenu).map((b) => b.code)
    const retenir = () => { try { localStorage.setItem(cle, JSON.stringify(obtenus)) } catch { /* ignoré */ } }
    const frais = vus === null ? [] : obtenus.filter((c) => !vus.includes(c)) // première visite : pas de fanfare
    if (!frais.length) { retenir(); return undefined }
    const id = window.setTimeout(() => {
      retenir() // seulement une fois la fanfare jouée
      setNouveaux(frais)
      jouerBadge()
      const b = badges.find((x) => x.code === frais[0])
      notify(t('Nouveau badge : {nom} !', { nom: t(b.titre) }))
      reagirMascotte({ state: 'celebrate', face: 'starry-eyed', message: t('Nouveau badge : {nom} !', { nom: t(b.titre) }) })
    }, 900)
    return () => window.clearTimeout(id)
  }, [badges, userId, notify, t])
  return (
    <div className="card mb">
      <h3>{t('Mes badges')}</h3>
      <ul className="badges-profil">
        {badges.map((b, i) => (
          <li key={b.code} className={`badge-p${b.obtenu ? ' obtenu' : ''}${nouveaux.includes(b.code) ? ' nouveau' : ''}`} style={{ animationDelay: `${i * 70}ms` }}
            title={t(b.description)}>
            <span className="badge-medaille">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONES_BADGES[b.code]} /></svg>
            </span>
            <b>{t(b.titre)}</b>
            <small>{b.obtenu ? t('Obtenu') : b.progression > 0 ? `${Math.round(b.progression * 100)} %` : t('À débloquer')}</small>
            {!b.obtenu && b.progression > 0 && <span className="badge-jauge"><span style={{ width: `${b.progression * 100}%` }} /></span>}
          </li>
        ))}
      </ul>
    </div>
  )
}

/** US03 — Consulter son profil, avec son tableau de bord. */
export default function ProfilePage() {
  const { user } = useAuth()
  const t = useT()
  const locale = useLocale()
  const sombre = useTheme() === 'dark'
  const [tab, setTab] = useState(null)
  const [heure, setHeure] = useState(() => new Date().getHours())
  useEffect(() => { api('/users/me/tableau/').then(setTab).catch(() => setTab(false)) }, [])
  useEffect(() => { const id = window.setInterval(() => setHeure(new Date().getHours()), 60000); return () => window.clearInterval(id) }, [])
  const moment = momentDuJour(heure, sombre)
  const depuis = new Date(user.date_joined).toLocaleDateString(locale, { month: 'long', year: 'numeric' })
  const proprio = tab && (tab.annonces > 0 || tab.pretees > 0)

  return (
    <div className="wrap page">
      <div className={`profil-banniere moment-${moment}`} style={moment === 'nuit' ? { '--fond-nuit': `url(${fondNuit})` } : undefined}>
        <span className="ciel" aria-hidden="true"><span className="astre" /><span className="etoiles" /></span>
        <Avatar user={user} size="lg" />
        <div className="grow">
          <p className="salut">{t(SALUTS[moment])}, {user.first_name}</p>
          <h1 style={{ margin: 0 }}>{user.first_name} {user.last_name}</h1>
          <p style={{ margin: '4px 0 0' }}>{user.city && `${user.city} · `}{t('Membre depuis {date}', { date: depuis })}</p>
        </div>
        <Link className="btn ghost" to="/profil/modifier">{t('Modifier mon profil')}</Link>
      </div>

      {tab && (
        <>
          <div className="chiffres">
            <Chiffre valeur={tab.empruntees} libelle={t('Locations')} icone="🎒" />
            <Chiffre valeur={tab.pretees} libelle={t('Objets prêtés')} delai={120} icone="🤝" />
            <Chiffre valeur={tab.gains} libelle={t('DT gagnés')} delai={240} icone="💰" />
            <Chiffre valeur={tab.note} decimales={1} suffixe=" ★" libelle={tab.nb_avis ? t('{n} avis', { n: tab.nb_avis }) : t('Pas encore de note')} delai={360} icone="⭐" />
          </div>
          <div className="profil-duo">
            <Anneau pct={tab.completion} etapes={tab.etapes} />
            {proprio
              ? <CourbeGains mois={tab.gains_mois} total={tab.gains_mois.reduce((s, m) => s + m.total, 0)} />
              : (
                <div className="card profil-courbe vide">
                  <h3>{t('Vos objets peuvent rapporter')}</h3>
                  <p className="muted small">{t('Proposez un objet qui dort chez vous : vos gains apparaîtront ici, mois par mois.')}</p>
                  <Link className="btn sm" to="/annonces/publier">{t('Publier une annonce')}</Link>
                </div>
              )}
          </div>
          <Badges badges={tab.badges} userId={user.id} />
        </>
      )}
      {tab === null && <div className="chiffres" aria-hidden="true">{[0, 1, 2, 3].map((i) => <div key={i} className="chiffre sq-bloc" />)}</div>}

      <div className="card mb">
        <h3>{t('Présentation')}</h3>
        {user.bio ? <p className="pre" style={{ margin: 0 }}>{user.bio}</p> : <p className="muted" style={{ margin: 0 }}>{t("Vous n'avez pas encore écrit de présentation.")}</p>}
      </div>

      <div className="card mb">
        <h3>{t('Mes informations privées')}</h3>
        <div className="grid-2 small">
          <p><span className="muted">{t('Email')}</span><br />{user.email}{' '}
            {user.email_verified ? <span className="pill ok">{t('vérifié')}</span> : <span className="pill warn">{t('à confirmer')}</span>}
            {user.compte_google && <span className="pill" style={{ marginInlineStart: 4 }}>{t('lié à Google')}</span>}</p>
          <p><span className="muted">{t('Téléphone')}</span><br />{user.phone || '—'}</p>
        </div>
        <p className="small muted" style={{ margin: 0 }}>{t('Ces informations ne sont jamais affichées sur votre profil public.')}</p>
      </div>

      <div className="card mb row between">
        <div><h3 style={{ marginBottom: 4 }}>{t('Mes préférences de location')}</h3>
          <p className="small muted" style={{ margin: 0 }}>{t('Catégories, ville et budget : elles personnalisent vos recommandations « Pour vous ».')}</p></div>
        <Link className="btn ghost" to="/profil/preferences">{t('Modifier')}</Link>
      </div>

      <div className="row small" style={{ marginTop: 30, gap: 18 }}>
        <Link className="muted" to={`/membres/${user.id}`}>{t('Voir mon profil public')}</Link>
        <Link className="muted" to="/avis">{t('Voir mes avis')}</Link>
        <Link className="muted" to="/profil/supprimer">{t('Supprimer mon compte')}</Link>
      </div>
    </div>
  )
}
