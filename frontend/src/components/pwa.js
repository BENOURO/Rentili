/*
  Application installable : enregistre le service worker et garde l'invitation d'installation de Chrome/Edge
  pour la proposer au bon moment (« Installer l'application » dans le menu du compte).
*/
import { useSyncExternalStore } from 'react'

let invitation = null
const abonnes = new Set()
const prevenir = () => abonnes.forEach((f) => f())

if (typeof window !== 'undefined') {
  if ('serviceWorker' in navigator && window.isSecureContext) {
    window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}) })
  }
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); invitation = e; prevenir() })
  window.addEventListener('appinstalled', () => { invitation = null; prevenir() })
}

export const useInstallable = () => useSyncExternalStore(
  (f) => { abonnes.add(f); return () => abonnes.delete(f) }, () => !!invitation, () => false,
)

export async function installer() {
  if (!invitation) return false
  invitation.prompt()
  const { outcome } = await invitation.userChoice
  invitation = null
  prevenir()
  return outcome === 'accepted'
}
