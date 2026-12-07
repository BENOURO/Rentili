import { useT } from '../i18n'

/** Badge « Vérifié » : l'adresse email du membre est confirmée. */
export default function BadgeVerifie({ court = false }) {
  const t = useT()
  return (
    <span className="verifie" title={t('Adresse email confirmée')}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 3 4.5 6v5.5c0 4.4 3.1 8.1 7.5 9.5 4.4-1.4 7.5-5.1 7.5-9.5V6L12 3z" /><path d="m8.8 12.2 2.2 2.2 4.3-4.6" />
      </svg>
      {court ? <span className="sr-only">{t('Vérifié')}</span> : t('Vérifié')}
    </span>
  )
}
