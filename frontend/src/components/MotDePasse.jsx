/** Champ mot de passe avec un bouton « Afficher » (la mascotte jette alors un œil). */
import { useT } from '../i18n'
export default function MotDePasse({ label, name, value, onChange, errors, visible, onToggle, help, onFocus, onBlur, autoComplete = 'new-password' }) {
  const list = errors?.[name]
  const t = useT()
  return (
    <div className="field">
      <label htmlFor={name}>{label}<span className="req"> *</span></label>
      {/* le focus est suivi sur le bloc entier : cliquer « Afficher » ne fait pas quitter le mot de passe */}
      <div className="mdp" onFocus={onFocus} onBlur={onBlur}>
        <input id={name} name={name} type={visible ? 'text' : 'password'} className="input" value={value}
          onChange={onChange} aria-invalid={Boolean(list)} autoComplete={autoComplete} required />
        <button type="button" className="mdp-voir" onClick={onToggle} onMouseDown={(e) => e.preventDefault()}
          aria-pressed={visible} aria-label={`${visible ? t('Masquer') : t('Afficher')} · ${label}`}>
          {visible ? t('Masquer') : t('Afficher')}
        </button>
      </div>
      {help && <div className="help">{help}</div>}
      {Array.isArray(list) && list.map((m) => <div className="err" key={m}>{t(m)}</div>)}
    </div>
  )
}
