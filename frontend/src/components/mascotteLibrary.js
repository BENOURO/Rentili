import visages from '../assets/visages.json'

/**
 * Visages dessinés ajoutés au catalogue (format Avatar Lab, voir avatars.bible-strong.app/face-authoring.md) :
 * heart-eyes, starry-eyed, wink, annoyed, dizzy, knocked-out, teary. Partagés par Kirby, Cloudee et Zven.
 *
 * États ajoutés au catalogue pour nos mascottes. L'état « idle » du catalogue enchaîne des clips qui
 * tournent beaucoup la tête (Idle_A, Idle_D) : par-dessus, le regard qui suit le curseur se perdait.
 * Ces deux états ne jouent que le clip calme Idle_B, pour que ce soit le regard qui mène.
 * - suivre : au repos, le regard suit le curseur ;
 * - ecoute : un champ a le focus, le regard va vers ce champ (yeux ouverts, sans le visage « calm »).
 */
export const bibliotheque = (faces = []) => ({
  clips: [],
  faces: [...visages, ...faces],
  states: [
    { name: 'suivre', clips: ['Idle_B'] },
    { name: 'ecoute', clips: ['Idle_B'] },
  ],
})
