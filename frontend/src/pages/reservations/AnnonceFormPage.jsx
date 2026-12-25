import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../../api/client'
import Field from '../../components/Field'
import { useToast } from '../../components/Toast'
import { reagirMascotte } from '../../components/evenements'
import { useAuth } from '../../auth/AuthContext'
import { traduire, useT } from '../../i18n'
import { dt } from './format'
import { Battant } from '../../components/porte/Porte'
import '../../components/porte/Porte.css'
import { porteCategorie, styleCouleur } from '../../components/porte/couleurs'
import './reservations.css'
import '../../avance/avance.css'

export default function AnnonceFormPage({ mode = 'create' }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const notify = useToast()
  const editing = mode === 'edit'
  const { user } = useAuth()
  const t = useT()
  const carte = useRef(null)
  const [photosActuelles, setPhotosActuelles] = useState([])
  const [categories, setCategories] = useState([])
  const [form, setForm] = useState({ titre: '', description: '', categorie_id: '', ville: '', prix_jour: '', caution: '0' })
  const [photos, setPhotos] = useState([])
  const [previews, setPreviews] = useState([])
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    api('/reservations/annonces/categories/').then(setCategories).catch(() => setCategories([]))
  }, [])

  useEffect(() => {
    if (!editing) return
    api(`/reservations/annonces/${id}/`).then((a) => {
      setForm({
        titre: a.titre, description: a.description, categorie_id: a.categorie?.id || '',
        ville: a.ville, prix_jour: a.prix_jour, caution: a.caution,
      })
      setPhotosActuelles((a.photos || []).map((p) => p.image))
    }).catch(() => navigate('/annonces'))
  }, [editing, id, navigate])

  const set = (e) => setForm({ ...form, [e.target.name]: e.target.value })
  const [redaction, setRedaction] = useState(false)

  async function rediger() {
    setRedaction(true)
    try {
      const categorie = categories.find((c) => String(c.id) === String(form.categorie_id))?.nom || ''
      const r = await api('/ia/description/', { method: 'POST', body: { titre: form.titre, categorie, ville: form.ville } })
      setForm((f) => ({ ...f, description: r.description }))
    } catch (err) { setErrors(err.fields) } finally { setRedaction(false) }
  }

  function onPhotos(e) {
    const files = Array.from(e.target.files || []).slice(0, 8)
    setPhotos(files)
    setPreviews(files.map((file) => URL.createObjectURL(file)))
  }

  async function onSubmit(e) {
    e.preventDefault()
    setBusy(true); setErrors({})
    const body = new FormData()
    Object.entries(form).forEach(([key, value]) => body.append(key, value))
    photos.forEach((photo) => body.append('photos', photo))
    try {
      const annonce = await api(`/reservations/annonces/${editing ? `${id}/` : ''}`, {
        method: editing ? 'PATCH' : 'POST',
        body,
      })
      notify(editing ? 'Annonce mise à jour.' : 'Annonce publiée.')
      if (!editing) reagirMascotte({ state: 'celebrate', face: 'starry-eyed', message: traduire('Ton objet est en ligne !') })
      await envolerCarte()
      navigate(`/annonces/${annonce.id}`)
    } catch (err) {
      setErrors(Object.keys(err.fields).length ? err.fields : { non_field_errors: [err.message] })
    } finally { setBusy(false) }
  }

  /** Publication : la carte d'aperçu s'envole vers « Objets » dans le menu, puis on ouvre l'annonce. */
  function envolerCarte() {
    const el = carte.current
    const cible = document.querySelector('.nav a[href="/annonces"]')
    if (!el || !cible || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return Promise.resolve()
    const a = el.getBoundingClientRect()
    const b = cible.getBoundingClientRect()
    const clone = el.cloneNode(true)
    Object.assign(clone.style, { position: 'fixed', left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, margin: 0, zIndex: 9999, pointerEvents: 'none' })
    document.body.appendChild(clone)
    el.style.visibility = 'hidden'
    const dx = b.left + b.width / 2 - (a.left + a.width / 2)
    const dy = b.top + b.height / 2 - (a.top + a.height / 2)
    const anim = clone.animate([
      { transform: 'none', opacity: 1 },
      { transform: `translate(${dx * 0.3}px, ${dy * 0.3 - 60}px) scale(.8) rotate(-6deg)`, opacity: 1, offset: 0.4 },
      { transform: `translate(${dx}px, ${dy}px) scale(.06) rotate(-14deg)`, opacity: 0.2 },
    ], { duration: 850, easing: 'cubic-bezier(.5, 0, .3, 1)' })
    return anim.finished.then(() => {
      clone.remove()
      cible.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.25)' }, { transform: 'scale(1)' }], { duration: 380, easing: 'ease-out' })
    }).catch(() => clone.remove())
  }

  const categorie = categories.find((c) => String(c.id) === String(form.categorie_id))?.nom
  const image = previews[0] || photosActuelles[0]
  const porte = porteCategorie(categorie || 'autre')

  return (
    <div className="wrap page"><div className="publier-grille"><div>
            <h1>{editing ? 'Modifier mon annonce' : 'Publier une annonce'}</h1>
      <form onSubmit={onSubmit} noValidate>
        {errors.non_field_errors && <div className="alert">{errors.non_field_errors.join(' ')}</div>}
        <Field label="Titre" name="titre" value={form.titre} onChange={set} errors={errors} required maxLength={120} placeholder="Ex. Perceuse-visseuse Bosch 18V" />
        <Field label="Description" name="description" as="textarea" rows={5} value={form.description} onChange={set} errors={errors} required placeholder="Décrivez l'objet, son état et les accessoires inclus." />
        <p className="small" style={{ margin: '-8px 0 14px' }}>
          <button type="button" className="link-btn" disabled={redaction} onClick={rediger}>{redaction ? 'Rédaction…' : "Proposer une description avec l'IA"}</button>
          <span className="muted"> (à relire et compléter)</span>
        </p>
        <div className="grid-2">
          <Field label="Catégorie" name="categorie_id" as="select" value={form.categorie_id} onChange={set} errors={errors}>
            <option value="">Choisir une catégorie</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
          </Field>
          <Field label="Ville" name="ville" value={form.ville} onChange={set} errors={errors} required placeholder="Tunis" />
        </div>
        <div className="grid-2">
          <Field label="Prix par jour (DT)" name="prix_jour" type="number" min="0" step="0.01" value={form.prix_jour} onChange={set} errors={errors} required />
          <Field label="Caution (DT)" name="caution" type="number" min="0" step="0.01" value={form.caution} onChange={set} errors={errors} required />
        </div>
        <div className="field">
          <label htmlFor="photos">Photos {editing ? '(remplacera les photos actuelles)' : ''}</label>
          <input id="photos" name="photos" type="file" accept="image/*" multiple onChange={onPhotos} />
          {errors.photos && <div className="err">{errors.photos.join(' ')}</div>}
          {previews.length > 0 && <div className="photo-previews">{previews.map((src, i) => <img key={src} src={src} alt={`Aperçu ${i + 1}`} />)}</div>}
        </div>
        <div className="row between">
          <Link className="muted" to="/annonces">Annuler</Link>
          <button className="btn" disabled={busy}>{busy ? 'Enregistrement…' : editing ? 'Mettre à jour' : 'Publier l’annonce'}</button>
        </div>
      </form>
    </div>
      <aside className="apercu-annonce" aria-label={t('Aperçu de votre annonce')}>
        <p className="apercu-titre">{t('Aperçu en direct')}</p>
        {/* la porte est fermée tant qu'il n'y a pas de photo ; la première photo l'ouvre */}
        <div ref={carte} className="seuil" style={styleCouleur(porte.couleur)}>
          <span className={`seuil-baie apercu-baie${image ? ' ouvre' : ''}`}>
            {image && <img key={image} src={image} alt="" />}
            <Battant key={`g${porte.graine}`} cote="g" graine={porte.graine} coupe /><Battant key={`d${porte.graine}`} cote="d" graine={porte.graine} coupe />
          </span>
          <span className="prix seuil-prix"><span key={form.prix_jour} className="pop">{form.prix_jour ? dt(form.prix_jour) : '0 DT'}</span> <small>{t('/ jour')}</small></span>
          <span className={`seuil-titre${form.titre ? '' : ' fantome'}`}>{form.titre || t('Le titre de votre objet')}</span>
          <span className="seuil-lieu">{[form.ville || t('Votre ville'), t('chez {nom}', { nom: user?.first_name || '…' })].join(', ')}</span>
          {Number(form.caution) > 0 && <span key={form.caution} className="seuil-lieu pop">{t('Caution : {m}', { m: dt(form.caution) })}</span>}
          <span className="seuil-etat libre">{t("Libre aujourd'hui")}</span>
        </div>
        <p className="muted small">{t('Voilà comment les autres membres verront votre objet.')}</p>
      </aside>
    </div></div>
  )
}
