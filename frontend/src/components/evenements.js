/*
  Les réactions du compagnon (Cloudee, rejoint par Kirby pour les grandes joies), depuis n'importe quelle page :
    reagirMascotte({ state: 'celebrate', face: 'heart-eyes', message: 'Demande acceptée !' })
  États utiles : celebrate, happy, sad, angry, thinking, waking ; visages : heart-eyes, starry-eyed, wink, teary…
*/
export const EVT_MASCOTTE = 'rentili:mascotte'

export function reagirMascotte(humeur, ms) {
  window.dispatchEvent(new CustomEvent(EVT_MASCOTTE, { detail: { ...humeur, ms } }))
}

/** Ouvre le menu rapide (Ctrl+K) depuis n'importe où, par exemple le bouton loupe du menu. */
export const ouvrirPalette = () => window.dispatchEvent(new Event('rentili:palette'))
