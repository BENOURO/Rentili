import { useT } from '../i18n'

/** L'inscription taille une clé : chaque champ rempli correctement lui ajoute une dent. */
export default function CleEnCours({ faits, total }) {
  const t = useT()
  const fini = faits === total
  return (
    <div className={`cle-en-cours${fini ? ' finie' : ''}`} role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={faits} aria-label={t('Votre clé : {n} sur {m}', { n: faits, m: total })}>
      <svg viewBox="0 0 300 74" aria-hidden="true">
        <circle cx="34" cy="30" r="22" /><path d="M56 30H286" />
        {Array.from({ length: total }, (_, i) => <path key={i} className={`dent${i < faits ? ' taillee' : ''}`} d={`M${286 - i * 25} 30v${[26, 17, 30, 14, 24, 19][i % 6]}`} />)}
      </svg>
    </div>
  )
}
