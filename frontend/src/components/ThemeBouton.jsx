import { basculerTheme, useTheme } from './theme'
import { useT } from '../i18n'

/** Bouton soleil / lune du menu : bascule entre thème clair et sombre. */
export default function ThemeBouton() {
  const theme = useTheme()
  const sombre = theme === 'dark'
  const t = useT()
  return (
    <button type="button" className="theme-bouton" onClick={basculerTheme}
      aria-label={sombre ? t('Passer en mode clair') : t('Passer en mode sombre')} title={sombre ? t('Mode clair') : t('Mode sombre')}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {sombre ? (
          <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
          </>
        ) : (
          <path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z" />
        )}
      </svg>
    </button>
  )
}
