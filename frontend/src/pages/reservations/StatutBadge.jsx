import { useT } from '../../i18n'
import { STATUTS } from './format'

export default function StatutBadge({ statut }) {
  const t = useT()
  const s = STATUTS[statut] || { label: statut, cls: '' }
  return <span className={`statut ${s.cls}`}>{t(s.label)}</span>
}
