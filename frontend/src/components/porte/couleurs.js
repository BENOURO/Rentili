/*
  Les couleurs des portes. Une catégorie ou un membre garde toujours la même porte : même couleur, mêmes clous.
  fond : le bois peint ; nuit : ses creux et ses ombres ; clair : là où le soleil tape ; encre : le texte posé dessus.
*/
export const PORTES = {
  bleu: { fond: '#0b5fd0', nuit: '#0747a3', clair: '#3b86ee', encre: '#ffffff' },
  ocre: { fond: '#f0ab1f', nuit: '#c98608', clair: '#ffcb5c', encre: '#14225c' },
  vert: { fond: '#11835a', nuit: '#0a6243', clair: '#35a97e', encre: '#ffffff' },
  grenat: { fond: '#a8234f', nuit: '#7d143a', clair: '#cf4c78', encre: '#ffffff' },
  turquoise: { fond: '#087e90', nuit: '#055e6c', clair: '#2fa9bb', encre: '#ffffff' },
  violet: { fond: '#6741b8', nuit: '#4a2c8d', clair: '#8f6ddb', encre: '#ffffff' },
  bois: { fond: '#a9602c', nuit: '#7d431a', clair: '#cd8850', encre: '#ffffff' },
}
const ORDRE = ['bleu', 'ocre', 'vert', 'grenat', 'turquoise', 'violet', 'bois']

const sansAccents = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

// les catégories du catalogue : leur porte, et l'objet qui dort derrière
const CATEGORIES = {
  bricolage: { couleur: 'ocre', graine: 5, objet: 'perceuse' },
  camping: { couleur: 'vert', graine: 12, objet: 'tente' },
  photo: { couleur: 'grenat', graine: 3, objet: 'appareil' },
  evenementiel: { couleur: 'violet', graine: 21, objet: 'sono' },
  jardin: { couleur: 'turquoise', graine: 8, objet: 'tondeuse' },
  puericulture: { couleur: 'bleu', graine: 17, objet: 'poussette' },
}

const somme = (s) => [...sansAccents(s)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7)

/** La porte d'une catégorie (par son nom). Une catégorie ajoutée plus tard en reçoit une aussi, toujours la même. */
export function porteCategorie(nom) {
  const connue = CATEGORIES[sansAccents(nom)]
  if (connue) return connue
  const n = somme(nom)
  return { couleur: ORDRE[n % ORDRE.length], graine: n % 97, objet: null }
}

/** La porte d'un membre (par son numéro). */
export function porteMembre(id) {
  const n = Number(id) || 0
  return { couleur: ORDRE[(n * 3) % ORDRE.length], graine: 100 + n }
}

/** Les variables CSS d'une couleur de porte, à poser sur un élément. */
export const styleCouleur = (couleur) => {
  const c = PORTES[couleur] || PORTES.bleu
  return { '--porte': c.fond, '--porte-nuit': c.nuit, '--porte-clair': c.clair, '--porte-encre': c.encre }
}

/** Les objets détourés livrés avec le site (public/objets). Une photo de démonstration porte le même nom de fichier. */
const DETOURES = ['appareil', 'perceuse', 'poussette', 'sono', 'tente', 'tondeuse']
export function objetDetoure(photo) {
  // Django ajoute sept caractères quand le nom existe déjà : tente_upIWwwR.jpg
  const nom = String(photo || '').split('/').pop().split('.')[0].replace(/_[A-Za-z0-9]{7}$/, '')
  return DETOURES.includes(nom) ? `/objets/${nom}.webp` : null
}
