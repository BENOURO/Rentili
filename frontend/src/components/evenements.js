/*
  Les réactions du compagnon (Cloudee, rejoint par Kirby pour les grandes joies), depuis n'importe quelle page :
    reagirMascotte({ state: 'celebrate', face: 'heart-eyes', message: 'Demande acceptée !' })
  États utiles : celebrate, happy, sad, angry, thinking, waking ; visages : heart-eyes, starry-eyed, wink, teary…
*/
export const EVT_MASCOTTE = 'rentili:mascotte'

let fete = -Infinity
/** À chaque pluie de pétales (confettis.js). */
export const noterFete = () => { fete = performance.now() }

export function reagirMascotte(humeur, ms) {
  // pas de mauvaise nouvelle pendant la fête : une ancienne demande refusée, vue juste après en avoir envoyé une autre
  if (humeur.state === 'sad' && performance.now() - fete < 6000) return
  window.dispatchEvent(new CustomEvent(EVT_MASCOTTE, { detail: { ...humeur, ms } }))
}

/** Ouvre le menu rapide (Ctrl+K) depuis n'importe où, par exemple le bouton loupe du menu. */
export const ouvrirPalette = () => window.dispatchEvent(new Event('rentili:palette'))
