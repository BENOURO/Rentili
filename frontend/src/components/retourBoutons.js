/*
  Des boutons qui répondent, partout sans rien changer aux pages :
  - on appuie : le bouton s'enfonce (CSS, :active) ;
  - le serveur travaille : un petit sablier tourne dans le bouton ;
  - c'est fait : le bouton devient vert avec ✓ ;
  - erreur : il secoue doucement la tête.
  Le bouton concerné est le dernier `.btn` cliqué (ou le bouton qui a envoyé le formulaire) juste avant l'appel à l'API.
  Un bouton peut s'en passer avec l'attribut data-sans-retour.
*/
const FENETRE = 700 // ms entre le clic et le départ de la requête
let arme = null
const suivis = new Map()

function armer(el) {
  if (!el || !el.classList?.contains('btn') || el.hasAttribute('data-sans-retour')) return
  arme = { el, t: performance.now() }
}

function poser(el, etat, ms) {
  window.clearTimeout(el._retour)
  if (etat) el.setAttribute('data-etat', etat); else el.removeAttribute('data-etat')
  if (ms) el._retour = window.setTimeout(() => el.removeAttribute('data-etat'), ms)
}

if (typeof window !== 'undefined') {
  document.addEventListener('click', (e) => armer(e.target.closest?.('button.btn')), true)
  document.addEventListener('submit', (e) => armer(e.submitter || e.target.querySelector?.('button.btn:not([type="button"])')), true)

  window.addEventListener('rentili:api', ({ detail: { phase, id, ok } }) => {
    if (phase === 'debut') {
      if (!arme || performance.now() - arme.t > FENETRE || !arme.el.isConnected) return
      const el = arme.el
      arme = null
      // une requête rapide n'affiche pas de sablier (pas de clignotement)
      const minuteur = window.setTimeout(() => el.isConnected && poser(el, 'charge'), 160)
      suivis.set(id, { el, minuteur })
      return
    }
    const suivi = suivis.get(id)
    if (!suivi) return
    suivis.delete(id)
    window.clearTimeout(suivi.minuteur)
    if (!suivi.el.isConnected) return
    poser(suivi.el, ok ? 'ok' : 'erreur', ok ? 1100 : 650)
  })
}
