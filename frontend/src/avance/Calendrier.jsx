import { useMemo, useState } from 'react'
import { api } from '../api/client'
import { useToast } from '../components/Toast'
import { periode } from '../pages/reservations/format'

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const dans = (jour, p) => jour >= p.date_debut && jour <= p.date_fin
const JOURS = ['L', 'M', 'M', 'J', 'V', 'S', 'D']

/** US27 — Calendrier de disponibilité. Le propriétaire bloque une période en cliquant le premier puis le dernier jour. */
export default function Calendrier({ annonce, proprietaire, onChange }) {
  const notify = useToast()
  const [mois, setMois] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1) })
  const [sel, setSel] = useState([])
  const [motif, setMotif] = useState('')
  const [busy, setBusy] = useState(false)
  const aujourdhui = iso(new Date())

  const cases = useMemo(() => {
    const debut = (mois.getDay() + 6) % 7
    const nb = new Date(mois.getFullYear(), mois.getMonth() + 1, 0).getDate()
    return [...Array(debut).fill(null), ...Array.from({ length: nb }, (_, i) => iso(new Date(mois.getFullYear(), mois.getMonth(), i + 1)))]
  }, [mois])

  const etat = (j) => {
    if (j < aujourdhui) return 'passe'
    if (annonce.periodes_reservees.some((p) => dans(j, p))) return 'reserve'
    if (annonce.periodes_bloquees.some((p) => dans(j, p))) return 'bloque'
    return 'libre'
  }
  const [a, b] = sel.length === 2 ? [...sel].sort() : [sel[0], sel[0]]
  const selectionne = (j) => sel.length > 0 && j >= a && j <= b

  function clic(j) {
    if (etat(j) !== 'libre') return
    setSel((s) => (s.length === 1 ? [s[0], j] : [j]))
  }

  async function bloquer() {
    setBusy(true)
    try {
      await api(`/reservations/annonces/${annonce.id}/indisponibilites/`, { method: 'POST', body: { date_debut: a, date_fin: b, motif } })
      notify('Période bloquée : elle ne peut plus être réservée.')
      setSel([]); setMotif(''); onChange()
    } catch (err) {
      const f = err.fields
      notify(f.non_field_errors?.[0] || f.date_fin?.[0] || err.message, 'error')
    } finally { setBusy(false) }
  }

  async function debloquer(id) {
    await api(`/reservations/annonces/${annonce.id}/indisponibilites/${id}/`, { method: 'DELETE' })
    notify('Période débloquée.'); onChange()
  }

  const changer = (n) => setMois((m) => new Date(m.getFullYear(), m.getMonth() + n, 1))
  const premierMois = mois <= new Date(new Date().getFullYear(), new Date().getMonth(), 1)

  return (
    <div>
      <div className="cal">
        <div className="cal-head">
          <button type="button" className="btn ghost sm" onClick={() => changer(-1)} disabled={premierMois} aria-label="Mois précédent">←</button>
          <b>{mois.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</b>
          <button type="button" className="btn ghost sm" onClick={() => changer(1)} aria-label="Mois suivant">→</button>
        </div>
        <div className="cal-grid">
          {JOURS.map((j, i) => <span key={i} className="dow">{j}</span>)}
          {cases.map((j, i) => {
            if (!j) return <span key={`v${i}`} />
            const cls = `cal-day ${etat(j)} ${selectionne(j) ? 'sel' : ''} ${j === aujourdhui ? 'today' : ''}`
            const n = Number(j.slice(8))
            return proprietaire && etat(j) === 'libre'
              ? <button type="button" key={j} className={cls} onClick={() => clic(j)}>{n}</button>
              : <span key={j} className={cls}>{n}</span>
          })}
        </div>
        <div className="cal-legend">
          <span><i style={{ background: 'var(--libre)' }} />Libre</span>
          <span><i style={{ background: 'var(--red-soft)' }} />Réservé</span>
          <span><i style={{ background: 'var(--gris-soft)' }} />Indisponible</span>
        </div>
      </div>
      {proprietaire && (
        <div className="resa-form" style={{ marginTop: 10 }}>
          {sel.length === 0 ? <p className="small muted" style={{ margin: 0 }}>Pour bloquer des dates (réparation, usage personnel…), cliquez sur le premier puis le dernier jour.</p> : (
            <>
              <b className="small">Bloquer {periode(a, b)}</b>
              <input className="input" placeholder="Motif (facultatif, visible par les locataires)" maxLength={120} value={motif} onChange={(e) => setMotif(e.target.value)} />
              <div className="row">
                <button type="button" className="btn sm" onClick={bloquer} disabled={busy}>Bloquer ces dates</button>
                <button type="button" className="btn ghost sm" onClick={() => setSel([])}>Annuler</button>
              </div>
            </>
          )}
          {annonce.periodes_bloquees.length > 0 && (
            <ul className="periodes">{annonce.periodes_bloquees.map((p) => (
              <li key={p.id} style={{ background: 'var(--gris-soft)', color: 'var(--ink-2)' }}>
                {periode(p.date_debut, p.date_fin)}{p.motif && ` · ${p.motif}`} <button type="button" className="link-btn" onClick={() => debloquer(p.id)}>débloquer</button>
              </li>))}
            </ul>
          )}
        </div>
      )}
      {!proprietaire && annonce.periodes_bloquees.length > 0 && (
        <p className="small muted" style={{ marginTop: 8 }}>Indisponible : {annonce.periodes_bloquees.map((p) => periode(p.date_debut, p.date_fin) + (p.motif ? ` (${p.motif})` : '')).join(', ')}</p>
      )}
    </div>
  )
}
