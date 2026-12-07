/*
  Traduction de RENTILI : français (langue d'origine), anglais, arabe.
  - La clé est la phrase française elle-même : t('Objets') → 'Items' / 'الأغراض'.
    Une phrase pas encore traduite reste en français (jamais de trou dans la page).
  - Variables : t('Bonjour {nom}', { nom: 'Sami' }).
  - <html lang="…" dir="rtl|ltr"> est mis à jour ; le choix est gardé dans localStorage.
*/
import { useSyncExternalStore } from 'react'
import en from './en'
import ar from './ar'

const CLE = 'rentili-langue'
const EVT = 'rentili-langue'
export const LANGUES = [
  { code: 'fr', court: 'FR', nom: 'Français', locale: 'fr-FR', dir: 'ltr' },
  { code: 'en', court: 'EN', nom: 'English', locale: 'en-GB', dir: 'ltr' },
  { code: 'ar', court: 'ع', nom: 'العربية', locale: 'ar-TN', dir: 'rtl' },
]
const DICOS = { en, ar }

const valide = (c) => LANGUES.some((l) => l.code === c)
export function langueActuelle() {
  const c = typeof document !== 'undefined' ? document.documentElement.lang : 'fr'
  return valide(c) ? c : 'fr'
}
export const infosLangue = (code = langueActuelle()) => LANGUES.find((l) => l.code === code) || LANGUES[0]

export function appliquerLangue(code) {
  const l = infosLangue(valide(code) ? code : 'fr')
  document.documentElement.lang = l.code
  document.documentElement.dir = l.dir
}

export function changerLangue(code) {
  if (!valide(code)) return
  try { localStorage.setItem(CLE, code) } catch { /* ignoré */ }
  appliquerLangue(code)
  window.dispatchEvent(new Event(EVT))
}

const abonner = (rappel) => { window.addEventListener(EVT, rappel); return () => window.removeEventListener(EVT, rappel) }
export const useLangue = () => useSyncExternalStore(abonner, langueActuelle, () => 'fr')

/** Traduit une phrase française dans la langue donnée (par défaut la langue actuelle). */
export function traduire(phrase, vars, code = langueActuelle()) {
  let s = (DICOS[code] && DICOS[code][phrase]) || phrase
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m))
  return s
}

/** Hook : const t = useT() ; la page se redessine quand la langue change. */
export function useT() {
  const code = useLangue()
  return (phrase, vars) => traduire(phrase, vars, code)
}

/** Locale pour les dates et les nombres (fr-FR, en-GB, ar-TN : mois tunisiens « جانفي، فيفري… »). */
export const useLocale = () => infosLangue(useLangue()).locale
