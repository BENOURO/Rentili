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
import Porte from '../../components/porte/Porte'
import { porteMembre, styleCouleur } from '../../components/porte/couleurs'
import { traceMotif } from '../../components/porte/clous'
import '../../avance/avance.css'
import './profil.css'

/** Moment de la journée : le ciel au-dessus de la porte change (matin, journée, soir, nuit). */
function momentDuJour(heure, sombre) {
  if (sombre || heure >= 21 || heure < 6) return 'nuit'
  if (heure < 11) return 'matin'
  if (heure < 17) return 'jour'
  return 'soir'
}
const SALUTS = { matin: 'Bonjour', jour: 'Bonjour', soir: 'Bonsoir', nuit: 'Bonne nuit' }

/** Un chiffre qui monte de 0 jusqu'à sa valeur. */
function Chiffre({ valeur, libelle, decimales = 0, delai = 0 }) {
  const v = useCompteur(valeur ?? 0, 1200, delai)
  const locale = useLocale()
  return (
    <div className="kpi">
      <b>{valeur == null ? '–' : v.toLocaleString(locale, { minimumFractionDigits: decimales, maximumFractionDigits: decimales })}</b>
      <span className="muted">{libelle}</span>
    </div>
  )
}

const CLOUS_ANNEAU = 36

/** « Profil complet à N % » : un anneau de clous qui se plantent un à un, et ce qu'il reste à faire. */
function Anneau({ pct, etapes }) {
  const t = useT()
  const [plantes, setPlantes] = useState(0)
  useEffect(() => { const id = requestAnimationFrame(() => requestAnimationFrame(() => setPlantes(Math.round((pct / 100) * CLOUS_ANNEAU)))); return () => cancelAnimationFrame(id) }, [pct])
  const affiche = useCompteur(pct, 1300)
  const reste = etapes.filter((e) => !e.fait)
  const lien = (cle) => (cle === 'preferences' ? '/profil/preferences' : '/profil/modifier')
  return (
    <section className="profil-anneau">
      <div className="anneau" role="img" aria-label={t('Profil complet à {n} %', { n: pct })}>
        <svg viewBox="0 0 120 120" aria-hidden="true">
          {Array.from({ length: CLOUS_ANNEAU }, (_, i) => {
            const a = (i / CLOUS_ANNEAU) * Math.PI * 2 - Math.PI / 2
            return <circle key={i} className={i < plantes ? 'plante' : undefined} cx={60 + 52 * Math.cos(a)} cy={60 + 52 * Math.sin(a)} r="3.4" style={{ transitionDelay: `${i * 26}ms` }} />
          })}
        </svg>
        <b>{Math.round(affiche)}<small>%</small></b>
      </div>
      <div className="grow">
        <h2>{pct === 100 ? t('Profil complet, bravo !') : t('Complétez votre profil')}</h2>
        {reste.length === 0
          ? <p className="muted">{t('Les autres membres vous font davantage confiance.')}</p>
          : <ul className="etapes">{reste.map((e) => <li key={e.cle}><Link to={lien(e.cle)}>{t(e.libelle)}</Link></li>)}</ul>}
      </div>
    </section>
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
    <section className="profil-courbe">
      <h2>{t('Mes gains')}</h2>
      <p><b>{Math.round(total6).toLocaleString(locale)} DT</b> <span className="muted">{t('6 derniers mois')}</span></p>
      <svg viewBox={`0 0 ${L} ${H}`} className="courbe" role="img" aria-label={t('Gains par mois')}>
        <path className="courbe-aire" d={aire} />
        <path className="courbe-ligne" d={ligne} pathLength="1" />
        {pts.map(([x, y], i) => (
          <g key={mois[i].mois} className="courbe-point" style={{ animationDelay: `${0.25 + i * 0.16}s` }}>
            <circle cx={x} cy={y} r="4"><title>{`${nomMois(mois[i].mois)} : ${mois[i].total} DT`}</title></circle>
            <text x={x} y={H - 6} textAnchor="middle">{nomMois(mois[i].mois)}</text>
          </g>
        ))}
      </svg>
    </section>
  )
}

// chaque badge ajoute un motif de clous à la porte : l'étoile, la rosace, le poisson…
const MOTIFS_BADGES = {
  premiere_location: ['etoile', 'bleu'], cinq_locations: ['rosace', 'grenat'], verifie: ['mihrab', 'vert'],
  proprietaire: ['jarre', 'ocre'], repond_vite: ['poisson', 'turquoise'], bien_note: ['soleil', 'violet'],
}
const Medaillon = ({ code }) => {
  const [motif, couleur] = MOTIFS_BADGES[code] || ['losange', 'bois']
  const { fins, gros } = traceMotif(motif, 50, 54, 30)
  return (
    <span className="badge-panneau" style={styleCouleur(couleur)}>
      <svg viewBox="0 0 100 100" aria-hidden="true"><path className="clou" d={fins} /><path className="clou-reflet" d={fins} transform="translate(-.5 -.6)" /><path className="clou gros" d={gros} /></svg>
    </span>
  )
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
    <section className="profil-badges">
      <h2>{t('Mes badges')}</h2>
      <p className="muted">{t('Chaque badge ajoute un motif de clous à votre porte.')}</p>
      <ul className="badges-profil">
        {badges.map((b, i) => (
          <li key={b.code} className={`badge-p${b.obtenu ? ' obtenu' : ''}${nouveaux.includes(b.code) ? ' nouveau' : ''}`} style={{ animationDelay: `${i * 70}ms` }}
            title={t(b.description)}>
            <Medaillon code={b.code} />
            <b>{t(b.titre)}</b>
            <small>{b.obtenu ? t('Obtenu') : b.progression > 0 ? `${Math.round(b.progression * 100)} %` : t('À débloquer')}</small>
            {!b.obtenu && b.progression > 0 && <span className="badge-jauge"><span style={{ width: `${b.progression * 100}%` }} /></span>}
          </li>
        ))}
      </ul>
    </section>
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

  const [chezSoi, setChezSoi] = useState(false) // la porte s'ouvre quand on arrive
  useEffect(() => { const id = window.setTimeout(() => setChezSoi(true), 500); return () => window.clearTimeout(id) }, [])
  const porte = porteMembre(user.id)

  return (
    <>
      <header className={`profil-tete moment-${moment}`}>
        <span className="ciel" aria-hidden="true"><i className="astre" /></span>
        <div className="wrap">
          <Porte {...porte} heurtoirs ouverte={chezSoi} className="profil-porte" onClick={() => setChezSoi((o) => !o)}>
            <span className="chez-lui"><Avatar user={user} size="lg" /></span>
          </Porte>
          <div className="profil-mot">
            <p>{t(SALUTS[moment])}, {user.first_name}</p>
            <h1>{user.first_name} {user.last_name}</h1>
            <p className="profil-lieu">{user.city && <span>{user.city}</span>}<span>{t('Membre depuis {date}', { date: depuis })}</span></p>
            <div className="row">
              <Link className="btn" to="/profil/modifier">{t('Modifier mon profil')}</Link>
              <Link className="btn ghost" to={`/membres/${user.id}`}>{t('Voir mon profil public')}</Link>
            </div>
          </div>
        </div>
      </header>

      <div className="wrap page profil">
        {tab && (
          <>
            <div className="kpis">
              <Chiffre valeur={tab.empruntees} libelle={t('Locations')} />
              <Chiffre valeur={tab.pretees} libelle={t('Objets prêtés')} delai={120} />
              <Chiffre valeur={tab.gains} libelle={t('DT gagnés')} delai={240} />
              <Chiffre valeur={tab.note} decimales={1} libelle={tab.nb_avis ? t('sur 5, {n} avis', { n: tab.nb_avis }) : t('Pas encore de note')} delai={360} />
            </div>
            <div className="profil-duo">
              <Anneau pct={tab.completion} etapes={tab.etapes} />
              {proprio
                ? <CourbeGains mois={tab.gains_mois} total={tab.gains_mois.reduce((s, m) => s + m.total, 0)} />
                : (
                  <section className="profil-courbe">
                    <h2>{t('Vos objets peuvent rapporter')}</h2>
                    <p className="muted">{t('Proposez un objet qui dort chez vous : vos gains apparaîtront ici, mois par mois.')}</p>
                    <Link className="btn" to="/annonces/publier">{t('Publier une annonce')}</Link>
                  </section>
                )}
            </div>
            <Badges badges={tab.badges} userId={user.id} />
          </>
        )}
        {tab === null && <div className="kpis" aria-hidden="true">{[0, 1, 2, 3].map((i) => <div key={i} className="kpi"><span className="sq" style={{ height: 64 }} /></div>)}</div>}

        <div className="profil-infos">
          <section>
            <h2>{t('Présentation')}</h2>
            {user.bio ? <p className="pre">{user.bio}</p> : <p className="muted">{t("Vous n'avez pas encore écrit de présentation.")}</p>}
          </section>
          <section>
            <h2>{t('Mes informations privées')}</h2>
            <dl>
              <dt>{t('Email')}</dt>
              <dd>{user.email} {user.email_verified ? <span className="pill ok">{t('vérifié')}</span> : <span className="pill warn">{t('à confirmer')}</span>} {user.compte_google && <span className="pill">{t('lié à Google')}</span>}</dd>
              <dt>{t('Téléphone')}</dt>
              <dd>{user.phone || '–'}</dd>
            </dl>
            <p className="small muted">{t('Ces informations ne sont jamais affichées sur votre profil public.')}</p>
          </section>
          {!user.is_staff && (
            <section>
              <h2>{t('Mes préférences de location')}</h2>
              <p className="muted">{t('Catégories, ville et budget : elles personnalisent vos recommandations « Pour vous ».')}</p>
              <Link className="btn ghost" to="/profil/preferences">{t('Modifier')}</Link>
            </section>
          )}
        </div>
        <p className="profil-liens">
          <Link to="/avis">{t('Voir mes avis')}</Link>
          <Link to="/profil/supprimer">{t('Supprimer mon compte')}</Link>
        </p>
      </div>
    </>
  )
}
