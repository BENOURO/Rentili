import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api/client'
import Field from '../../components/Field'
import { useToast } from '../../components/Toast'
import '../../avance/avance.css'

/** US11 — Mes préférences de location, utilisées pour les recommandations « Pour vous » (US12). */
export default function PreferencesPage() {
  const notify = useToast()
  const [categories, setCategories] = useState([])
  const [form, setForm] = useState(null)
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    api('/reservations/annonces/categories/').then(setCategories).catch(() => setCategories([]))
    api('/users/me/preferences/').then((p) => setForm({ ...p, pref_budget_max: p.pref_budget_max ?? '' }))
  }, [])

  if (!form) return <div className="wrap page muted">Chargement…</div>

  const basculer = (nom) => setForm((f) => ({
    ...f, pref_categories: f.pref_categories.includes(nom) ? f.pref_categories.filter((c) => c !== nom) : [...f.pref_categories, nom],
  }))

  async function onSubmit(e) {
    e.preventDefault()
    setBusy(true); setErrors({})
    try {
      await api('/users/me/preferences/', { method: 'PUT', body: { ...form, pref_budget_max: form.pref_budget_max === '' ? null : form.pref_budget_max } })
      notify('Préférences enregistrées : vos recommandations sont mises à jour.')
    } catch (err) { setErrors(err.fields) } finally { setBusy(false) }
  }

  return (
    <div className="wrap page narrow">
      <p className="small"><Link className="muted" to="/profil">← Mon profil</Link></p>
      <h1>Mes préférences</h1>
      <p className="muted">Elles servent à vous proposer les objets qui vous correspondent dans « Pour vous ».</p>
      <form className="card" onSubmit={onSubmit}>
        <div className="field">
          <label>Catégories qui m'intéressent</label>
          <div className="chips">
            {categories.map((c) => (
              <label key={c.id} className={form.pref_categories.includes(c.nom) ? 'on' : ''}>
                <input type="checkbox" checked={form.pref_categories.includes(c.nom)} onChange={() => basculer(c.nom)} />{c.nom}
              </label>
            ))}
          </div>
          {errors.pref_categories && <div className="err">{errors.pref_categories}</div>}
        </div>
        <div className="grid-2">
          <Field label="Ville où je cherche" name="pref_ville" value={form.pref_ville} errors={errors} placeholder="Ex. Tunis"
            onChange={(e) => setForm({ ...form, pref_ville: e.target.value })} help="Vide : la ville de votre profil." />
          <Field label="Budget max. par jour (DT)" name="pref_budget_max" type="number" min="1" step="1" value={form.pref_budget_max} errors={errors}
            onChange={(e) => setForm({ ...form, pref_budget_max: e.target.value })} />
        </div>
        <button className="btn" disabled={busy}>{busy ? 'Enregistrement…' : 'Enregistrer'}</button>
      </form>
    </div>
  )
}
