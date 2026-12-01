/*
  Carte de la Tunisie en 3D pour la page d'accueil : le pays en relief (contour Natural Earth,
  domaine public) et une épingle lumineuse par ville qui a des objets, d'autant plus haute
  qu'il y en a. Les coordonnées des villes viennent de la table ci-dessous.
*/
import contour from '../assets/tunisie.json'

// latitude, longitude des chefs-lieux de gouvernorat et des grandes villes
const VILLES = {
  tunis: [36.806, 10.181], ariana: [36.862, 10.195], 'ben arous': [36.754, 10.231], manouba: [36.808, 10.097],
  'la manouba': [36.808, 10.097], 'la marsa': [36.878, 10.325], carthage: [36.853, 10.323], 'sidi bou said': [36.869, 10.341],
  'la goulette': [36.818, 10.305], bizerte: [37.274, 9.874], nabeul: [36.456, 10.737], hammamet: [36.4, 10.616],
  kelibia: [36.847, 11.094], zaghouan: [36.403, 10.143], beja: [36.726, 9.182], jendouba: [36.501, 8.78],
  tabarka: [36.955, 8.758], kef: [36.182, 8.715], 'le kef': [36.182, 8.715], siliana: [36.085, 9.371],
  sousse: [35.825, 10.636], monastir: [35.777, 10.826], mahdia: [35.504, 11.062], msaken: [35.729, 10.58],
  enfidha: [36.13, 10.38], kairouan: [35.678, 10.096], kasserine: [35.168, 8.836], 'sidi bouzid': [35.038, 9.485],
  sfax: [34.74, 10.76], gafsa: [34.425, 8.784], tozeur: [33.919, 8.134], nefta: [33.873, 7.877],
  kebili: [33.705, 8.969], douz: [33.457, 9.02], gabes: [33.881, 10.098], matmata: [33.544, 9.968],
  medenine: [33.354, 10.505], djerba: [33.875, 10.857], 'houmt souk': [33.875, 10.857], zarzis: [33.504, 11.112],
  tataouine: [32.929, 10.451], 'ben guerdane': [33.138, 11.22],
}

const normaliser = (v) => v.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[-']/g, ' ').replace(/\s+/g, ' ').trim()
export const coordonnees = (ville) => VILLES[normaliser(ville || '')] || null

// projection simple, suffisante à cette échelle : longitude resserrée par le cosinus de la latitude moyenne
const LON0 = 9.52, LAT0 = 33.79, COS = Math.cos((33.8 * Math.PI) / 180), K = 0.82
const projeter = ([lon, lat]) => [(lon - LON0) * COS * K, (lat - LAT0) * K]

export function construireCarte(THREE, parVille, police = 'Manrope, system-ui, sans-serif') {
  const groupe = new THREE.Group()
  const EP = 0.12

  // le pays : continent + Djerba + Kerkennah, extrudés
  const formes = contour.polygones.map((poly) => {
    let pts = poly.map((c) => new THREE.Vector2(...projeter(c)))
    if (THREE.ShapeUtils.isClockWise(pts)) pts = pts.reverse()
    return new THREE.Shape(pts)
  })
  const geo = new THREE.ExtrudeGeometry(formes, { depth: EP, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.02, bevelSegments: 3, curveSegments: 4 })
  const terre = new THREE.MeshStandardMaterial({ color: 0xf1eadd, roughness: 0.82, metalness: 0 })
  const cotes = new THREE.MeshStandardMaterial({ color: 0xc4552b, roughness: 0.6 })
  const pays = new THREE.Mesh(geo, [terre, cotes])
  groupe.add(pays)

  // épingles
  const max = Math.max(1, ...parVille.map((v) => v.n))
  const matTige = new THREE.MeshStandardMaterial({ color: 0x1d2433, roughness: 0.5 })
  const matTete = new THREE.MeshStandardMaterial({ color: 0xc4552b, emissive: 0xff6a2b, emissiveIntensity: 0.55, roughness: 0.3 })
  const epingles = []
  parVille.forEach((v) => {
    const c = coordonnees(v.ville)
    if (!c) return
    const [x, y] = projeter([c[1], c[0]])
    const h = 0.28 + 0.55 * Math.sqrt(v.n / max)
    const e = new THREE.Group()
    e.position.set(x, y, EP + 0.03)

    const tige = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, h, 10), matTige)
    tige.rotation.x = Math.PI / 2
    tige.position.z = h / 2
    const tete = new THREE.Mesh(new THREE.SphereGeometry(0.06, 24, 16), matTete.clone())
    tete.position.z = h
    const onde = new THREE.Mesh(new THREE.RingGeometry(0.05, 0.07, 40),
      new THREE.MeshBasicMaterial({ color: 0xc4552b, transparent: true, opacity: 0.6, depthWrite: false }))
    onde.position.z = 0.003

    // étiquette « Sousse · 3 » toujours face à la caméra
    const can = document.createElement('canvas')
    can.width = 512; can.height = 128
    const g = can.getContext('2d')
    const texte = `${v.ville} · ${v.n}`
    g.font = `800 54px ${police}`
    const w = Math.min(500, g.measureText(texte).width + 56)
    g.fillStyle = 'rgba(29, 36, 51, .92)'
    g.beginPath(); g.roundRect((512 - w) / 2, 18, w, 92, 46); g.fill()
    g.fillStyle = '#FFE7A8'; g.textAlign = 'center'; g.textBaseline = 'middle'
    g.fillText(texte, 256, 66)
    const tex = new THREE.CanvasTexture(can)
    tex.colorSpace = THREE.SRGBColorSpace
    const etiquette = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true, toneMapped: false }))
    etiquette.scale.set(0.84, 0.21, 1)
    const largeurRel = w / 512 // part réelle du dessin occupée par la pastille
    etiquette.position.z = h + 0.2
    etiquette.renderOrder = 5

    e.add(tige, tete, onde, etiquette)
    e.userData = { ville: v.ville, n: v.n, largeurRel, tige, tete, onde, etiquette, h, survol: 0, delai: Math.random() * 0.25 }
    groupe.add(e)
    epingles.push(e)
  })

  // vm : 0 → 1 quand le chapitre de la carte arrive ; les épingles poussent l'une après l'autre.
  // vue = { camera, largeur, hauteur, grand } : sert à éviter que les étiquettes se chevauchent.
  const P = new THREE.Vector3()
  const animer = (vm, now, survolee, vue) => {
    const taille = vue.grand ? 1.7 : 1
    epingles.forEach((e, k) => {
      const d = e.userData
      const pousse = Math.min(1, Math.max(0, (vm - 0.35 - d.delai) / 0.4))
      const hp = d.h * (pousse * (2 - pousse)) // la tige monte, la tête reste ronde
      d.tige.scale.y = Math.max(0.001, hp / d.h)
      d.tige.position.z = hp / 2
      d.tete.position.z = hp
      d.etiquette.position.z = hp + 0.2 * taille
      d.tete.visible = pousse > 0.01
      d.survol += ((survolee === k ? 1 : 0) - d.survol) * 0.2
      d.tete.scale.setScalar(1 + d.survol * 0.6)
      d.tete.material.emissiveIntensity = 0.55 + d.survol * 0.9 + Math.sin(now / 420 + k) * 0.12
      const cycle = ((now / 1600 + k * 0.37) % 1)
      d.onde.scale.setScalar(1 + cycle * 3.2)
      d.onde.material.opacity = (1 - cycle) * 0.55 * pousse
      const zoom = taille * (1 + d.survol * 0.15)
      d.etiquette.scale.set(0.84 * zoom, 0.21 * zoom, 1)
      d.pousse = pousse
    })

    // étiquettes sans chevauchement : la ville survolée d'abord, puis celles qui ont le plus d'objets
    const places = []
    const ordre = epingles.map((e, k) => k).sort((a, b) =>
      (b === survolee) - (a === survolee) || epingles[b].userData.n - epingles[a].userData.n)
    const fov = (vue.camera.fov * Math.PI) / 180
    ordre.forEach((k) => {
      const d = epingles[k].userData
      d.etiquette.getWorldPosition(P)
      const dist = vue.camera.position.distanceTo(P)
      const pxParUnite = vue.hauteur / (2 * dist * Math.tan(fov / 2))
      const w = d.etiquette.scale.x * d.largeurRel * pxParUnite + 6
      const h = d.etiquette.scale.y * 0.72 * pxParUnite + 4
      P.project(vue.camera)
      const x = (P.x + 1) / 2 * vue.largeur, y = (1 - P.y) / 2 * vue.hauteur
      const libre = !places.some((r) => Math.abs(r.x - x) < (r.w + w) / 2 && Math.abs(r.y - y) < (r.h + h) / 2)
      const cible = libre ? d.pousse : 0
      d.visibleEt = (d.visibleEt ?? 0) + (cible - (d.visibleEt ?? 0)) * 0.25
      d.etiquette.material.opacity = d.visibleEt
      d.etiquette.visible = d.visibleEt > 0.02
      if (libre && d.pousse > 0.5) places.push({ x, y, w, h })
    })
  }

  // cibles du survol et du clic : la tête et l'étiquette de chaque épingle
  const cibles = epingles.flatMap((e, k) => [e.userData.tete, e.userData.etiquette].map((o) => { o.userData.index = k; return o }))

  const ciblesActives = () => cibles.filter((o) => o.visible)
  return { groupe, epingles, cibles, ciblesActives, animer }
}

// phrase du chapitre carte, à partir des villes du catalogue (t : fonction de traduction)
export function phraseCarte(a, t) {
  const villes = a?.par_ville || []
  if (!villes.length) return t('De Bizerte à Tataouine, chacun peut proposer ses objets. La carte se remplit à chaque nouvelle annonce.')
  const noms = villes.slice(0, 3).map((v) => v.ville)
  const reste = villes.length - noms.length
  const sep = t(', ')
  const liste = noms.length > 1 ? `${noms.slice(0, -1).join(sep)}${reste > 0 ? sep : t(' et ')}${noms.at(-1)}` : noms[0]
  const suite = reste > 1 ? t(' et {n} autres villes', { n: reste }) : reste === 1 ? t(' et 1 autre ville') : ''
  return t("Des objets à louer à {liste}{suite}. Cliquez sur une ville pour voir ce qu'on y loue.", { liste, suite })
}
