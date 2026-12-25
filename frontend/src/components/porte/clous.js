/*
  Les clous des portes tunisiennes.
  Sur les vieilles portes de la médina, des centaines de clous noirs dessinent des étoiles, des croissants, des poissons,
  des cyprès… Chaque maison a son dessin. Ici, chaque porte de RENTILI (une catégorie, un membre) a aussi le sien,
  toujours le même : il est calculé à partir d'un numéro (la « graine »).

  Repère d'une porte : 200 de large, 330 de haut, sommet en demi-cercle (centre 100,100, rayon 100).
  On ne calcule que le battant gauche (x de 0 à 100) ; le droit est son reflet.
*/
export const LARGEUR = 200
export const HAUTEUR = 330
const PAS = 6.4 // distance entre deux clous

/** Petit générateur aléatoire qui redonne toujours la même suite pour la même graine. */
function hasard(graine) {
  let a = (Math.imul((graine | 0) + 7, 2654435761) >>> 0) || 1
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Repose les points d'une ligne à intervalle régulier : un clou tous les PAS. */
function planter(ligne, ferme = false, pas = PAS) {
  const pts = ferme ? [...ligne, ligne[0]] : ligne
  let total = 0
  for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
  const n = Math.max(1, Math.round(total / pas))
  const ecart = total / n
  const sortie = []
  let reste = 0
  for (let i = 1; i < pts.length; i++) {
    const [x1, y1] = pts[i - 1], [x2, y2] = pts[i]
    const d = Math.hypot(x2 - x1, y2 - y1)
    let s = reste
    while (s < d - 1e-6) { sortie.push([x1 + ((x2 - x1) * s) / d, y1 + ((y2 - y1) * s) / d]); s += ecart }
    reste = s - d
  }
  if (!ferme) sortie.push(pts[pts.length - 1])
  return sortie
}

const TAU = Math.PI * 2
const tour = (f, de = 0, a = TAU, n = 72) => Array.from({ length: n + 1 }, (_, i) => f(de + ((a - de) * i) / n))
const cercle = (x, y, r, de = 0, a = TAU) => tour((t) => [x + r * Math.cos(t), y + r * Math.sin(t)], de, a)

/* ---- Les motifs : chacun reçoit son centre et son rayon, et renvoie ses clous ---- */
const MOTIFS = {
  // khatim, l'étoile à huit branches (deux carrés croisés)
  etoile(x, y, r) {
    const pts = Array.from({ length: 16 }, (_, i) => {
      const rr = i % 2 ? r * 0.765 : r
      const t = (i / 16) * TAU - Math.PI / 2
      return [x + rr * Math.cos(t), y + rr * Math.sin(t)]
    })
    return { fins: [...planter(pts, true), ...planter(cercle(x, y, r * 0.42).slice(0, -1), true)], gros: [[x, y]] }
  },
  // deux cercles qui se mordent : on garde le grand à gauche et le creux du petit, une étoile dans l'ouverture
  croissant(x, y, r) {
    const dehors = cercle(x, y, r, 0.7245, TAU - 0.7245)
    const dedans = cercle(x + 0.42 * r, y, 0.74 * r, TAU - 1.11, 1.11)
    return { fins: [...planter(dehors), ...planter(dedans).slice(1, -1)], gros: [[x + r * 0.5, y]] }
  },
  rosace(x, y, r) {
    const petales = tour((t) => { const k = r * (0.76 + 0.24 * Math.cos(6 * t)); return [x + k * Math.cos(t), y + k * Math.sin(t)] }, 0, TAU, 180)
    return { fins: [...planter(petales.slice(0, -1), true, 5.6), ...planter(cercle(x, y, r * 0.3).slice(0, -1), true)], gros: [[x, y]] }
  },
  losange(x, y, r) {
    const l = (k) => [[x, y - k], [x + k * 0.86, y], [x, y + k], [x - k * 0.86, y]]
    return { fins: [...planter(l(r), true), ...planter(l(r * 0.55), true)], gros: [[x, y]] }
  },
  poisson(x, y, r) {
    const h = r * 0.52
    const corps = [...tour((t) => [x - r * 0.18 + r * 0.82 * Math.cos(t), y + h * Math.sin(t)], 0.42, TAU - 0.42, 60)]
    return {
      fins: [...planter([[x + r, y + h * 0.95], ...corps, [x + r, y - h * 0.95]]), ...planter([[x + r, y - h * 0.95], [x + r * 0.8, y], [x + r, y + h * 0.95]]).slice(1, -1),
        ...planter([[x - r * 0.42, y - h * 0.62], [x - r * 0.3, y], [x - r * 0.42, y + h * 0.62]]).slice(1, -1)],
      gros: [[x - r * 0.68, y - h * 0.12]],
    }
  },
  soleil(x, y, r) {
    const rayons = Array.from({ length: 12 }, (_, i) => (i / 12) * TAU).flatMap((a) => planter([[x + r * 0.62 * Math.cos(a), y + r * 0.62 * Math.sin(a)], [x + r * Math.cos(a), y + r * Math.sin(a)]]))
    return { fins: [...rayons, ...planter(cercle(x, y, r * 0.42).slice(0, -1), true)], gros: [[x, y]] }
  },
  // la jarre et son bouquet
  jarre(x, y, r) {
    const profil = [[0.2, -0.12], [0.24, 0.02], [0.5, 0.2], [0.56, 0.46], [0.42, 0.76], [0.2, 0.96]]
    const c = (s) => profil.map(([a, d]) => [x + s * a * r, y + d * r])
    const tiges = [[-0.5, -0.72], [0, -0.98], [0.5, -0.72]].map(([a, d]) => planter([[x + a * 0.2 * r, y - 0.2 * r], [x + a * r, y + d * r]]))
    return { fins: [...planter([...c(-1), ...c(1).reverse()], true), ...tiges.flatMap((t) => t.slice(0, -1))], gros: [[x - 0.5 * r, y - 0.72 * r], [x, y - 0.98 * r], [x + 0.5 * r, y - 0.72 * r]] }
  },
  cypres(x, y, r) {
    const arbre = tour((t) => [x + r * 0.42 * Math.sin(t) * (1 - 0.5 * Math.cos(t)) ** 0.9, y - r * 0.1 - r * 0.86 * Math.cos(t)], 0, TAU, 80)
    return {
      fins: [...planter(arbre.slice(0, -1), true), ...planter([[x, y + r * 0.76], [x, y + r]]), ...planter([[x, y - r * 0.55], [x, y + r * 0.5]])],
      gros: [],
    }
  },
  oeil(x, y, r) {
    const haut = tour((t) => [x + r * Math.cos(t), y - r * 0.56 * Math.sin(t)], 0, Math.PI, 40)
    const bas = tour((t) => [x + r * Math.cos(t), y - r * 0.56 * Math.sin(t)], Math.PI, TAU, 40)
    return { fins: [...planter([...haut, ...bas.slice(1, -1)], true), ...planter(cercle(x, y, r * 0.3).slice(0, -1), true)], gros: [[x, y]] }
  },
  mihrab(x, y, r) {
    const l = r * 0.66
    const arc = (k, d) => [[x - l * k, y + r - d], ...cercle(x, y - r * 0.3, l * k, Math.PI, TAU), [x + l * k, y + r - d]]
    return { fins: [...planter(arc(1, 0)), ...planter(arc(0.52, 0)), ...planter([[x - l, y + r], [x + l, y + r]]).slice(1, -1)], gros: [[x, y - r * 0.3]] }
  },
}
const NOMS = Object.keys(MOTIFS)

/* Le haut de la porte : un quart de cercle par battant, la moitié d'un grand soleil */
const HAUTS = [
  () => ({ fins: [...planter(cercle(100, 100, 56, Math.PI, 1.5 * Math.PI)), ...planter(cercle(100, 100, 34, Math.PI, 1.5 * Math.PI))], gros: [] }),
  () => ({
    fins: planter(tour((t) => { const k = 52 * (0.8 + 0.2 * Math.cos(8 * t)); return [100 + k * Math.cos(t), 100 + k * Math.sin(t)] }, Math.PI, 1.5 * Math.PI, 90), false, 5.8),
    gros: [],
  }),
  () => ({
    fins: [1.07, 1.21, 1.36, 1.5].flatMap((a) => planter([[100 + 28 * Math.cos(a * Math.PI), 100 + 28 * Math.sin(a * Math.PI)], [100 + 66 * Math.cos(a * Math.PI), 100 + 66 * Math.sin(a * Math.PI)]]))
      .concat(planter(cercle(100, 100, 20, Math.PI, 1.5 * Math.PI))),
    gros: [],
  }),
]

/** La graine réservée à la grande porte de l'accueil. */
export const ACCUEIL = -1

const cache = new Map()

/** Tous les clous du battant gauche : { fins: [[x, y]…], gros: [[x, y]…] }, toujours identiques pour la même graine. */
export function clous(graine = 0) {
  if (cache.has(graine)) return cache.get(graine)
  const r = hasard(graine)
  const choisir = (l) => l[Math.floor(r() * l.length)]
  const fins = [], gros = []
  const ajouter = (m) => { fins.push(...m.fins); gros.push(...m.gros) }

  // le tour du battant, et les traverses
  fins.push(...planter([[8, 322], [8, 100], ...cercle(100, 100, 92, Math.PI, 1.5 * Math.PI).slice(1, -1), [95, 8.2]]))
  fins.push(...planter([[14, 322], [95, 322]]))
  fins.push(...planter([[95, 14], [95, 316]]))
  fins.push(...planter([[14, 112], [89, 112]]))
  ajouter((graine === ACCUEIL ? HAUTS[2] : choisir(HAUTS))())

  if (graine === ACCUEIL) { // la grande porte de l'accueil, composée à la main autour des heurtoirs
    fins.push(...planter([[14, 226], [89, 226]]))
    ajouter(MOTIFS.etoile(43, 168, 27)); ajouter(MOTIFS.cypres(51, 275, 41))
    gros.push([22, 126], [80, 126], [22, 212], [22, 240], [80, 240], [22, 310], [80, 310])
    const resultat = { fins, gros }
    cache.set(graine, resultat)
    return resultat
  }
  const composition = r()
  if (composition < 0.42) { // deux panneaux, un motif dans chacun
    const haut = choisir(NOMS)
    let bas = choisir(NOMS)
    if (bas === haut) bas = NOMS[(NOMS.indexOf(haut) + 3) % NOMS.length]
    fins.push(...planter([[14, 214], [89, 214]]))
    ajouter(MOTIFS[haut](51, 163, 35))
    ajouter(MOTIFS[bas](51, 268, 37))
  } else if (composition < 0.72) { // un grand motif à cheval sur les deux battants, et un petit de chaque côté en bas
    const R = 62
    fins.push(...planter(cercle(100, 186, R, 0.5 * Math.PI, 1.5 * Math.PI)))
    fins.push(...planter(tour((t) => { const k = R * 0.72 * (0.82 + 0.18 * Math.cos(8 * t)); return [100 + k * Math.cos(t), 186 + k * Math.sin(t)] }, 0.52 * Math.PI, 1.48 * Math.PI, 90)))
    fins.push(...planter(cercle(100, 186, R * 0.3, 0.55 * Math.PI, 1.45 * Math.PI)))
    fins.push(...planter([[14, 258], [89, 258]]))
    ajouter(MOTIFS[choisir(NOMS)](51, 290, 25))
    gros.push([24, 126], [24, 246])
  } else { // trois rangs de petits motifs
    const a = choisir(NOMS), b = choisir(NOMS)
    fins.push(...planter([[14, 181], [89, 181]]), ...planter([[14, 251], [89, 251]]))
    ajouter(MOTIFS[a](51, 146.5, 26)); ajouter(MOTIFS[b](51, 216, 27)); ajouter(MOTIFS[a](51, 286.5, 27))
  }
  const resultat = { fins, gros }
  cache.set(graine, resultat)
  return resultat
}

/** Le même dessin en tracé SVG : un seul <path> par battant (bouts ronds), donc très léger. */
const trace = (pts) => pts.map(([x, y]) => `M${x.toFixed(1)} ${y.toFixed(1)}h0`).join('')
const caches = new Map()
export function traces(graine = 0) {
  if (!caches.has(graine)) {
    const { fins, gros } = clous(graine)
    const miroir = (l) => l.map(([x, y]) => [LARGEUR / 2 - x, y]) // le battant droit commence à x = 100
    caches.set(graine, { g: { fins: trace(fins), gros: trace(gros) }, d: { fins: trace(miroir(fins)), gros: trace(miroir(gros)) } })
  }
  return caches.get(graine)
}

/** Une porte aussi grande que l'écran (l × h pixels) : le tracé des clous du battant gauche, puis du droit. */
export function tracesGrand(l, h) {
  const b = l / 2, u = Math.max(12, Math.min(b, h) / 34) // u : l'espace entre deux clous
  const R = Math.min(b * 0.82, h * 0.36), cy = h / 2
  const pts = [
    ...planter([[u * 1.6, u * 1.6], [b - u * 1.6, u * 1.6], [b - u * 1.6, h - u * 1.6], [u * 1.6, h - u * 1.6]], true, u),
    ...planter(cercle(b, cy, R, 0.5 * Math.PI, 1.5 * Math.PI), false, u),
    ...planter(cercle(b, cy, R * 0.93, 0.5 * Math.PI, 1.5 * Math.PI), false, u),
    // une demi-étoile à huit branches par battant : l'étoile est entière quand la porte est fermée
    ...planter(Array.from({ length: 9 }, (_, i) => { const r = R * 0.84 * (i % 2 ? 0.765 : 1), a = 0.5 * Math.PI + (i / 8) * Math.PI; return [b + r * Math.cos(a), cy + r * Math.sin(a)] }), false, u),
    ...planter(cercle(b, cy, R * 0.44, 0.5 * Math.PI, 1.5 * Math.PI), false, u),
  ].filter(([x]) => x < b - u * 0.6)
  for (const [x, y] of [[0.24, 0.13], [0.24, 0.87]]) {
    const k = u / 5.8 // même écart entre les clous que sur le reste de la porte
    pts.push(...MOTIFS.rosace(0, 0, 30).fins.map(([a, c]) => [b * x + a * k, h * y + c * k]))
  }
  return { g: trace(pts), d: trace(pts.map(([x, y]) => [b - x, y])), clou: u * 0.62 }
}

/** Un motif seul, en tracé SVG centré en (x, y) : les badges du profil, le livre d'or. */
export function traceMotif(nom, x, y, r) {
  const m = (MOTIFS[nom] || MOTIFS.etoile)(x, y, r)
  return { fins: trace(m.fins), gros: trace(m.gros) }
}
