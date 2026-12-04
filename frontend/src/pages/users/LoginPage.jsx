import { useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import Cloudee, { CLOUDEE_LIBRARY } from '../../components/Cloudee'
import Field from '../../components/Field'
import KirbyAside from '../../components/KirbyAside'
import { useT } from '../../i18n'
import { annoncerBienvenue, passerLaPorte } from '../../components/arrivee'
import MotDePasse from '../../components/MotDePasse'
import useMascotte from '../../components/useMascotte'
import fondAuth from '../../assets/fond-inscription.webp'
import GoogleButton from '../../avance/GoogleButton'

const EMAIL_OK = /^\S+@\S+\.\S+$/
const DETOURNE = [-0.95, 0.25] // tête tournée à l'opposé du formulaire
const HEUREUX = 'happy-drawn' // le visage dessiné de Cloudee

/** US02 — Se connecter, avec Cloudee (le cousin de Kirby) qui réagit à chaque interaction. */
// la porte s'ouvre depuis la mascotte (grande à côté du formulaire, ou petite sur téléphone)
function depuisMascotte() {
  const el = [...document.querySelectorAll('.kirby-scene, .kirby-mini')].find((e) => e.offsetParent !== null)
  const r = el?.getBoundingClientRect()
  return r ? [r.left + r.width / 2, r.top + r.height / 2] : [window.innerWidth / 2, window.innerHeight / 2]
}

export default function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  // après la connexion : son profil, sauf si on venait d'une page qui demandait d'être connecté (ex. réserver un objet)
  const from = useLocation().state?.from || '/profil'
  const cloudee = useRef(null)
  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [sortie, setSortie] = useState(false) // animation de sortie après la réussite
  const [reussi, setReussi] = useState(null) // prénom une fois connecté
  const [echecs, setEchecs] = useState(0)
  const [focus, setFocus] = useState(null)
  const [voirMdp, setVoirMdp] = useState(false)
  const t = useT()
  const { eclair, reagir, calmer, sommeil } = useMascotte(t('Oh ! Tu es revenu ? Je faisais juste une petite sieste.'))

  async function onSubmit(e) {
    e.preventDefault()
    if (!form.email.trim() || !form.password) {
      setError(t('Renseignez votre email et votre mot de passe.'))
      reagir({ state: 'angry', message: t('Il me faut ton email ET ton mot de passe !') }, 2800)
      return
    }
    setBusy(true); setError('')
    try {
      const user = await login(form.email, form.password)
      setReussi(user.first_name || '')
      // la mascotte fait la fête, le formulaire s'efface, puis la porte s'ouvre sur la page suivante
      annoncerBienvenue('connexion')
      setSortie(true)
      window.setTimeout(() => { const [x, y] = depuisMascotte(); passerLaPorte(x, y, () => navigate(from, { replace: true }), { initiales: user.initials }) }, 750)
    } catch (err) {
      setError(err.message)
      const n = echecs + 1
      setEchecs(n)
      if (n >= 3) reagir({ state: 'sad', face: 'knocked-out', message: t('Ça fait trois fois… Tu veux essayer « Mot de passe oublié » ?') }, 3600)
      else reagir({ state: 'angry', message: n === 2 ? t('Encore raté ! Vérifie bien les majuscules.') : t('Hmm, email ou mot de passe incorrect.') }, 3000)
    } finally { setBusy(false) }
  }
  const set = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value })
    if (error) setError('')
  }
  const suivre = (name) => ({ onFocus: () => { if (name.startsWith('password')) calmer(); setFocus(name) }, onBlur: () => setFocus((f) => (f === name ? null : f)) })

  // un compte de démonstration : un clic remplit l'email, Cloudee souffle le mot de passe
  const prendreDemo = (email) => {
    setForm({ email, password: '' })
    setError('')
    cloudee.current?.poke('nod')
    reagir({ state: 'happy', face: 'wink', message: t('C\'est noté ! Le mot de passe de démo est « rentili2026 ».') }, 3200)
  }

  // ---- l'humeur de Cloudee, de la plus importante à la plus ordinaire ----
  let humeur
  if (reussi !== null) humeur = { state: 'celebrate', face: 'heart-eyes', message: reussi ? t('Content de te revoir, {nom} !', { nom: reussi }) : t('Content de te revoir !') }
  else if (busy) humeur = { state: 'thinking', message: t('Je vérifie…') }
  else if (eclair) humeur = eclair
  else if (sommeil === 2) humeur = { state: 'sleeping', message: t('Zzz… (bouge la souris pour me réveiller)') }
  else if (sommeil === 1) humeur = { state: 'drowsy', message: t('Je vais finir par m\'endormir, moi…') }
  else if (focus === 'password') {
    humeur = voirMdp
      ? { state: 'suspicious', face: 'inspecting', message: t('Juste un petit coup d\'œil…') }
      : { state: 'shy', lookAt: DETOURNE, message: t('Je regarde ailleurs, vas-y !') }
  } else if (focus === 'email') {
    humeur = {
      state: 'ecoute',
      message: form.email.includes('@') && !EMAIL_OK.test(form.email) ? t('Il manque encore un bout à cet email…') : t('Ton email, s\'il te plaît.'),
    }
  } else if (error) humeur = { state: 'suivre', face: 'annoyed', message: t('On réessaie ? Je crois en toi.') }
  else if (EMAIL_OK.test(form.email) && form.password) humeur = { state: 'happy', face: HEUREUX, message: t('Tout est prêt, clique sur « Se connecter » !') }
  else humeur = { state: 'suivre', message: t('Coucou ! Moi c\'est Cloudee, le cousin de Kirby.') }

  return (
    <div className={`auth${sortie ? ' sortie' : ''}`}>
      <KirbyAside
        ref={cloudee}
        humeur={humeur}
        avatar={Cloudee}
        library={CLOUDEE_LIBRARY}
        nom="Cloudee"
        fond={fondAuth}
        vif
        titre={t('Content de vous revoir.')}
        texte={t('Retrouvez vos annonces, vos réservations et vos messages là où vous les avez laissés.')}
      />
      <div className="auth-main"><div className="box">
        <div className="kirby-mini" aria-hidden="true">
          <Cloudee state={humeur.state} face={humeur.face} lookAt={humeur.lookAt} library={CLOUDEE_LIBRARY} size={72} />
          <p>{humeur.message}</p>
        </div>
        <h1>{t('Bon retour')}</h1>
        <p className="muted">{t('Pas encore de compte ?')} <Link to="/inscription">{t('Inscrivez-vous')}</Link>.</p>
        <form onSubmit={onSubmit} noValidate>
          {error && <div className="alert">{error}</div>}
          <Field label={t('Email')} name="email" type="email" value={form.email} onChange={set} required autoComplete="email" {...suivre('email')} />
          <MotDePasse label={t('Mot de passe')} name="password" value={form.password} onChange={set} autoComplete="current-password"
            visible={voirMdp} onToggle={() => setVoirMdp((v) => !v)} {...suivre('password')} />
          <p className="small" style={{ margin: '-6px 0 14px', textAlign: 'end' }}><Link className="muted" to="/mot-de-passe-oublie">{t('Mot de passe oublié ?')}</Link></p>
          <button className="btn block" disabled={busy || reussi !== null}>{busy ? t('Connexion…') : reussi !== null ? t('Connecté !') : t('Se connecter')}</button>
        </form>
        <GoogleButton redirect={from} />
        <div className="demo-accounts"><b>{t('Comptes de démonstration')}</b> — {t('mot de passe')} <code>rentili2026</code><br />
          {['yasmine@rentili.tn', 'karim@rentili.tn'].map((m) => (
            <span key={m}><button type="button" className="demo-pick" onClick={() => prendreDemo(m)}><code>{m}</code></button> · </span>
          ))}
          admin : <button type="button" className="demo-pick" onClick={() => prendreDemo('admin@rentili.tn')}><code>admin@rentili.tn</code></button></div>
      </div></div>
    </div>
  )
}
