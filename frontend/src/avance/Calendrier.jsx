import { useMemo, useState } from 'react'
import { api } from '../api/client'
import { useToast } from '../components/Toast'
import { periode } from '../pages/reservations/format'
import { useLocale, useT } from '../i18n'

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const dans = (jour, p) => jour >= p.date_debut && jour <= p.date_fin

/** US27 — Calendrier de disponibilité. Le propriétaire bloque une période en cliquant le premier puis le dernier jour. */
export default function Calendrier({ annonce, proprietaire, onChange }) {
  const notify = useToast()
  const t = useT()
  const locale = useLocale()
  // lundi 1er janvier 2024 : le nom court des sept jours dans la langue choisie
  const jours = Array.from({ length: 7 }, (_, i) => new Date(2024, 0, 1 + i).toLocaleDateString(locale, { weekday: 'narrow' }))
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
      notify(t('Période bloquée : elle ne peut plus être réservée.'))
      setSel([]); setMotif(''); onChange()
    } catch (err) {
      const f = err.fields
      notify(f.non_field_errors?.[0] || f.date_fin?.[0] || err.message, 'error')
    } finally { setBusy(false) }
  }

  async function debloquer(id) {
    await api(`/reservations/annonces/${annonce.id}/indisponibilites/${id}/`, { method: 'DELETE' })
    notify(t('Période débloquée.')); onChange()
  }

  const changer = (n) => setMois((m) => new Date(m.getFullYear(), m.getMonth() + n, 1))
  const premierMois = mois <= new Date(new Date().getFullYear(), new Date().getMonth(), 1)

  return (
    <div>
      <div className="cal">
        <div className="cal-head">
          <button type="button" className="btn ghost sm" onClick={() => changer(-1)} disabled={premierMois} aria-label={t('Mois précédent')}>←</button>
          <b>{mois.toLocaleDateString(locale, { month: 'long', year: 'numeric' })}</b>
          <button type="button" className="btn ghost sm" onClick={() => changer(1)} aria-label={t('Mois suivant')}>→</button>
        </div>
        <div className="cal-grid">
          {jours.map((j, i) => <span key={i} className="dow">{j}</span>)}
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
          <span><i style={{ background: 'var(--libre)' }} />{t('Libre')}</span>
          <span><i style={{ background: 'var(--red-soft)' }} />{t('Réservé')}</span>
          <span><i style={{ background: 'var(--gris-soft)' }} />{t('Indisponible')}</span>
        </div>
      </div>
      {proprietaire && (
        <div className="resa-form" style={{ marginTop: 10 }}>
          {sel.length === 0 ? <p className="small muted" style={{ margin: 0 }}>{t('Pour bloquer des dates (réparation, usage personnel…), cliquez sur le premier puis le dernier jour.')}</p> : (
            <>
              <b className="small">{t('Bloquer {p}', { p: periode(a, b) })}</b>
              <input className="input" placeholder={t('Motif (facultatif, visible par les locataires)')} maxLength={120} value={motif} onChange={(e) => setMotif(e.target.value)} />
              <div className="row">
                <button type="button" className="btn sm" onClick={bloquer} disabled={busy}>{t('Bloquer ces dates')}</button>
                <button type="button" className="btn ghost sm" onClick={() => setSel([])}>{t('Annuler')}</button>
              </div>
            </>
          )}
          {annonce.periodes_bloquees.length > 0 && (
            <ul className="periodes">{annonce.periodes_bloquees.map((p) => (
              <li key={p.id} style={{ background: 'var(--gris-soft)', color: 'var(--ink-2)' }}>
                {periode(p.date_debut, p.date_fin)}{p.motif && ` (${p.motif})`} <button type="button" className="link-btn" onClick={() => debloquer(p.id)}>{t('débloquer')}</button>
              </li>))}
            </ul>
          )}
        </div>
      )}
      {!proprietaire && annonce.periodes_bloquees.length > 0 && (
        <p className="small muted" style={{ marginTop: 8 }}>{t('Indisponible')} : {annonce.periodes_bloquees.map((p) => periode(p.date_debut, p.date_fin) + (p.motif ? ` (${p.motif})` : '')).join(', ')}</p>
      )}
    </div>
  )
}
