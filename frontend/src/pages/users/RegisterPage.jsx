import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../../api/client'
import { useAuth } from '../../auth/AuthContext'
import Field from '../../components/Field'
import Kirby, { KIRBY_LIBRARY } from '../../components/Kirby'
import AuthCote from '../../components/AuthCote'
import CleEnCours from '../../components/CleEnCours'
import { useT } from '../../i18n'
import { annoncerBienvenue, passerLaPorte } from '../../components/arrivee'
import MotDePasse from '../../components/MotDePasse'
import useMascotte from '../../components/useMascotte'

const EMAIL_PRIS = 'Un compte existe déjà avec cette adresse email.'
const OBLIGATOIRE = 'Ce champ est obligatoire.'
const EMAIL_OK = /^\S+@\S+\.\S+$/

const DETOURNE = [-0.95, 0.25] // tête tournée à l'opposé du formulaire

/** US01 — S'inscrire, avec Kirby qui réagit à chaque interaction. */
export default function RegisterPage() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const kirby = useRef(null)
  const [form, setForm] = useState({ first_name: '', last_name: '', email: '', city: '', password: '', password2: '' })
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const [sortie, setSortie] = useState(false) // animation de sortie après la réussite
  const [reussi, setReussi] = useState(false)
  const [focus, setFocus] = useState(null)
  const [voirMdp, setVoirMdp] = useState(false)
  const t = useT()
  const { eclair, reagir, calmer, sommeil } = useMascotte(t('Hein ? Je ne dormais pas, je réfléchissais !'))

  const set = (e) => {
    const { name, value } = e.target
    setForm((f) => ({ ...f, [name]: value }))
    if (errors[name]) setErrors((prev) => { const next = { ...prev }; delete next[name]; return next }) // nouvelle saisie : on revérifie
    // le mot de passe atteint 8 caractères : Kirby approuve d'un signe de tête, sans se retourner
    if (name === 'password' && value.length === 8 && form.password.length === 7) {
      kirby.current?.poke('nod')
      reagir({ state: 'approving', face: 'wink', lookAt: DETOURNE, message: t('8 caractères, c\'est bon. Je ne regarde toujours pas !') }, 1800)
    }
  }

  // Vérifie l'email 600 ms après la dernière frappe : Kirby prévient avant même l'envoi du formulaire
  useEffect(() => {
    const email = form.email.trim()
    if (!EMAIL_OK.test(email)) return undefined
    let actif = true
    const timer = setTimeout(async () => {
      try {
        const r = await api(`/auth/email-disponible/?email=${encodeURIComponent(email)}`)
        if (!actif) return
        if (!r.disponible) {
          setErrors((prev) => ({ ...prev, email: [EMAIL_PRIS] }))
          reagir({ state: 'angry', message: t('Hé ! Cet email a déjà un compte. Tu veux plutôt te connecter ?') }, 3000)
        } else {
          kirby.current?.poke('nod')
          reagir({ state: 'happy', face: 'starry-eyed', message: t('Cet email est libre, parfait !') }, 1800)
        }
      } catch { /* serveur injoignable : la vérification se fera à l'envoi */ }
    }, 600)
    return () => { actif = false; clearTimeout(timer) }
  }, [form.email, reagir, t])

  async function onSubmit(e) {
    e.preventDefault()
    const manquants = {}
    for (const champ of ['first_name', 'last_name', 'email', 'password', 'password2']) {
      if (!form[champ].trim()) manquants[champ] = [OBLIGATOIRE]
    }
    if (form.email.trim() && !EMAIL_OK.test(form.email.trim())) manquants.email = ['Adresse email invalide.']
    if (Object.keys(manquants).length) {
      setErrors(manquants)
      reagir({ state: 'angry', message: Object.keys(manquants).length > 1 ? t('Il manque des choses ! Regarde les champs en rouge.') : t('Il manque quelque chose ! Regarde les champs en rouge.') }, 3000)
      return
    }
    if (form.password !== form.password2) {
      setErrors({ password2: ['Les deux mots de passe ne correspondent pas.'] })
      reagir({ state: 'angry', lookAt: DETOURNE, message: t('Les deux mots de passe ne sont pas pareils ! Recommence le deuxième.') }, 3000)
      return
    }
    setBusy(true); setErrors({})
    try {
      const { first_name, last_name, email, city, password } = form
      const nouveau = await register({ first_name, last_name, email, city, password })
      setReussi(true)
      // la mascotte fait la fête, le formulaire s'efface, puis la porte s'ouvre sur la page suivante
      annoncerBienvenue('inscription')
      setSortie(true)
      window.setTimeout(() => passerLaPorte(() => navigate('/profil'), { initiales: nouveau?.initials || `${first_name[0] || ''}${last_name[0] || ''}`.toUpperCase() }), 750)
    } catch (err) {
      if (err.fields && Object.keys(err.fields).length > 0) {
        setErrors(err.fields)
        const surMdp = Boolean(err.fields.password)
        reagir({
          state: 'angry',
          lookAt: surMdp ? DETOURNE : null,
          message: surMdp ? t('Ce mot de passe est trop facile à deviner. Choisis-en un plus solide !') : t('Le serveur n\'est pas d\'accord. Regarde les champs en rouge.'),
        }, 3200)
      } else {
        setErrors({ non_field_errors: [err.message || 'Impossible de créer le compte. Vérifiez que le serveur Django est démarré.'] })
        reagir({ state: 'sad', face: 'teary', message: t('Je n\'arrive pas à joindre le serveur… Réessaie dans un instant.') }, 3200)
      }
    } finally { setBusy(false) }
  }

  // ---- l'humeur de Kirby, de la plus importante à la plus ordinaire ----
  const prenom = form.first_name.trim()
  let humeur
  if (reussi) humeur = { state: 'celebrate', face: 'heart-eyes', message: prenom ? t('Bienvenue chez RENTILI, {nom} !', { nom: prenom }) : t('Bienvenue chez RENTILI !') }
  else if (busy) humeur = { state: 'thinking', message: t('Je crée ton compte…') }
  else if (eclair) humeur = eclair
  else if (sommeil === 2) humeur = { state: 'sleeping', message: t('Zzz… (bouge la souris pour me réveiller)') }
  else if (sommeil === 1) humeur = { state: 'drowsy', message: t('On continue ? Je commence à piquer du nez…') }
  else if (focus === 'password' || focus === 'password2') {
    const differe = focus === 'password2' && form.password2 && !form.password.startsWith(form.password2)
    if (voirMdp) humeur = { state: 'suspicious', face: 'inspecting', message: t('Bon… je jette juste un petit coup d\'œil.') }
    else if (differe) humeur = { state: 'confused', face: 'dizzy', lookAt: DETOURNE, message: t('Hmm, ça ne ressemble pas au premier mot de passe…') }
    else humeur = { state: 'shy', lookAt: DETOURNE, message: t('Je ne regarde pas, promis !') }
  } else if (focus) {
    // le regard va de lui-même au bout du texte tapé dans le champ (voir KirbyAside)
    const messages = {
      first_name: prenom ? t('Enchanté, {nom} !', { nom: prenom }) : t('Comment tu t\'appelles ?'),
      last_name: t('Et ton nom de famille ?'),
      email: form.email.includes('@') && !EMAIL_OK.test(form.email) ? t('Il manque encore un bout à cet email…') : t('Ton email, pour te connecter.'),
      city: t('Tu habites où ? C\'est facultatif.'),
    }
    humeur = { state: 'ecoute', message: messages[focus] }
  } else if (Object.keys(errors).length) humeur = { state: 'suivre', face: 'annoyed', message: t('Il reste un souci dans le formulaire, regarde en rouge.') }
  else humeur = { state: 'suivre', message: prenom ? t('On y est presque, {nom} !', { nom: prenom }) : t('Salut ! Moi c\'est Kirby. On crée ton compte ?') }

  // la clé : une dent par champ rempli correctement (le mot de passe en vaut deux)
  const tailles = [form.first_name.trim(), form.last_name.trim(), EMAIL_OK.test(form.email.trim()) && !errors.email, form.password.length >= 5,
    form.password.length >= 8 && !/^\d+$/.test(form.password) && !errors.password, form.password2 && form.password2 === form.password].filter(Boolean).length

  const suivre = (name) => ({ onFocus: () => { if (name.startsWith('password')) calmer(); setFocus(name) }, onBlur: () => setFocus((f) => (f === name ? null : f)) })

  return (
    <div className={`auth${sortie ? ' sortie' : ''}`}>
      <AuthCote ref={kirby} humeur={humeur} avatar={Kirby} library={KIRBY_LIBRARY} nom="Kirby" mur="vert" couleur="ocre" graine={24} />
      <div className="auth-main"><div className="box">
        <div className="auth-mini" aria-hidden="true">
          <Kirby state={humeur.state} face={humeur.face} lookAt={humeur.lookAt} library={KIRBY_LIBRARY} size={72} />
          <p>{humeur.message}</p>
        </div>
        <h1>{t('Créer un compte')}</h1>
        <p className="muted">{t('Déjà inscrit ?')} <Link to="/connexion">{t('Connectez-vous')}</Link>.</p>
        <CleEnCours faits={tailles} total={6} />
        <form onSubmit={onSubmit} noValidate>
          {errors.non_field_errors && <div className="alert">{errors.non_field_errors.map((m) => t(m)).join(' ')}</div>}
          <div className="grid-2">
            <Field label={t('Prénom')} name="first_name" value={form.first_name} onChange={set} errors={errors} required autoComplete="given-name" {...suivre('first_name')} />
            <Field label={t('Nom')} name="last_name" value={form.last_name} onChange={set} errors={errors} required autoComplete="family-name" {...suivre('last_name')} />
          </div>
          <Field label={t('Email')} name="email" type="email" value={form.email} onChange={set} errors={errors} required autoComplete="email" {...suivre('email')} />
          {errors.email?.includes(EMAIL_PRIS) && (
            <p className="help" style={{ marginTop: -8 }}>{t('Vous avez déjà un compte ?')} <Link to="/connexion">{t('Se connecter')}</Link></p>
          )}
          <Field label={t('Ville')} name="city" value={form.city} onChange={set} errors={errors} autoComplete="address-level2" {...suivre('city')} />
          <MotDePasse label={t('Mot de passe')} name="password" value={form.password} onChange={set} errors={errors}
            visible={voirMdp} onToggle={() => setVoirMdp((v) => !v)} {...suivre('password')}
            help={t('8 caractères minimum, pas uniquement des chiffres, pas un mot de passe courant.')} />
          <MotDePasse label={t('Confirmer le mot de passe')} name="password2" value={form.password2} onChange={set} errors={errors}
            visible={voirMdp} onToggle={() => setVoirMdp((v) => !v)} {...suivre('password2')} />
          <button className="btn block" disabled={busy || reussi}>{busy ? t('Création…') : reussi ? t('Compte créé !') : t('Créer mon compte')}</button>
          <p className="small muted" style={{ marginTop: 12 }}>{t('Un même compte permet de louer et de proposer des objets.')}</p>
        </form>
      </div></div>
    </div>
  )
}
