// Thème clair / sombre : <html data-theme="…">, choix gardé dans localStorage.
// Sans choix enregistré, on suit le réglage du téléphone ou de l'ordinateur.
import { useSyncExternalStore } from 'react'

const CLE = 'rentili-theme'
const racine = () => document.documentElement

export const themeActuel = () => (racine().dataset.theme === 'dark' ? 'dark' : 'light')

function appliquer(theme, { animer = true } = {}) {
  const html = racine()
  if (animer && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    html.classList.add('theme-transition')
    window.setTimeout(() => html.classList.remove('theme-transition'), 400)
  }
  html.dataset.theme = theme
}

export function basculerTheme() {
  const suivant = themeActuel() === 'dark' ? 'light' : 'dark'
  try { localStorage.setItem(CLE, suivant) } catch { /* navigation privée : le choix ne sera pas gardé */ }
  appliquer(suivant)
}

// le réglage système change (ex. passage automatique en sombre le soir) et l'utilisateur n'a rien choisi
if (typeof window !== 'undefined') {
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', (e) => {
    let choix = null
    try { choix = localStorage.getItem(CLE) } catch { /* ignoré */ }
    if (!choix) appliquer(e.matches ? 'dark' : 'light')
  })
}

function abonner(rappel) {
  const obs = new MutationObserver(rappel)
  obs.observe(racine(), { attributes: true, attributeFilter: ['data-theme'] })
  return () => obs.disconnect()
}

export const useTheme = () => useSyncExternalStore(abonner, themeActuel, () => 'light')
