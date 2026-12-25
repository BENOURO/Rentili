/*
  La porte de l'accueil, en 3D (three.js) : un mur blanchi à la chaux, un arc de pierre et de faïence,
  deux battants cloutés, trois heurtoirs, une bougainvillée, une lanterne, et l'ombre d'un arbre qui bouge.
  Tout est construit ici par le code : aucun modèle à télécharger.

  Repère : la porte est centrée en x = 0, le sol en y = 0, le mur en z = 0. Son ouverture fait 2 de large et 3,3 de haut
  (sommet en demi-cercle, centre à y = 2,3). Les clous viennent de clous.js, le même dessin que les portes du reste du site.
*/
import { ACCUEIL, clous } from '../porte/clous'

const RAYON = 1, NAISSANCE = 2.3 // rayon de l'arc, hauteur où il commence
const borne = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const adoucir = (t) => t * t * (3 - 2 * t)
const lerp = (a, b, t) => a + (b - a) * t

function hasard(graine) {
  let a = graine >>> 0
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}

/* ---- Les matières, peintes sur de petites toiles ---- */
const toile = (l, h, peindre) => { const c = document.createElement('canvas'); c.width = l; c.height = h; peindre(c.getContext('2d'), l, h); return c }

const crepi = () => toile(512, 512, (g, l, h) => {
  g.fillStyle = '#808080'; g.fillRect(0, 0, l, h)
  const r = hasard(4)
  for (let i = 0; i < 2600; i++) { // coups de brosse à la chaux, dans tous les sens
    const x = r() * l, y = r() * h, t = 8 + r() * 46, a = r() * Math.PI, v = r() > 0.5 ? 255 : 0
    g.strokeStyle = `rgba(${v},${v},${v},${0.02 + r() * 0.05})`; g.lineWidth = 2 + r() * 9; g.lineCap = 'round'
    for (const [dx, dy] of [[0, 0], [l, 0], [0, h], [-l, 0], [0, -h]]) { g.beginPath(); g.moveTo(x + dx, y + dy); g.lineTo(x + dx + Math.cos(a) * t, y + dy + Math.sin(a) * t); g.stroke() }
  }
})

const bois = () => toile(512, 1024, (g, l, h) => {
  g.fillStyle = '#9a9a9a'; g.fillRect(0, 0, l, h)
  const r = hasard(9)
  for (let i = 0; i < 900; i++) { const x = r() * l, v = r() > 0.5 ? 255 : 0; g.fillStyle = `rgba(${v},${v},${v},${0.03 + r() * 0.06})`; g.fillRect(x, r() * h, 1 + r() * 2.4, 60 + r() * 420) }
  for (const k of [0, 1 / 3, 2 / 3, 1]) { const x = k * l; g.fillStyle = 'rgba(0,0,0,.95)'; g.fillRect(x - 3, 0, 6, h); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x + 3, 0, 3, h) }
})

const pierre = (g, x, y, l, h, r) => { // un pavé, avec son grain
  const v = 0.9 + r() * 0.1
  g.fillStyle = `rgb(${Math.round(240 * v)},${Math.round(230 * v)},${Math.round(212 * v)})`; g.fillRect(x, y, l, h)
  for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '96,78,60'},${r() * 0.09})`; g.beginPath(); g.ellipse(x + r() * l, y + r() * h, 3 + r() * 16, 2 + r() * 7, r() * 3, 0, 7); g.fill() }
}
const paves = () => toile(1024, 512, (g, l, h) => {
  g.fillStyle = '#c9b797'; g.fillRect(0, 0, l, h)
  const r = hasard(31)
  for (let rang = 0; rang < 4; rang++) { let x = -((rang * 67) % 150); while (x < l) { const w = 120 + r() * 100; pierre(g, x + 3, rang * 128 + 3, w - 6, 122, r); x += w } }
})

/** Un carreau de faïence : l'étoile à huit branches bleue, son cœur jaune, quatre feuilles vertes. */
const faience = () => toile(256, 256, (g, l) => {
  g.fillStyle = '#fbfdff'; g.fillRect(0, 0, l, l)
  const etoile = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 16; i++) { const k = i % 2 ? r * 0.765 : r, a = (i / 16) * Math.PI * 2; g.lineTo(x + k * Math.cos(a), y + k * Math.sin(a)) } g.closePath(); g.fill() }
  for (const [x, y] of [[0, 0], [l, 0], [0, l], [l, l]]) { etoile(x, y, 74, '#0b5fd0'); etoile(x, y, 52, '#fbfdff'); etoile(x, y, 34, '#ffc93c') }
  etoile(l / 2, l / 2, 92, '#0b5fd0'); etoile(l / 2, l / 2, 72, '#fbfdff'); etoile(l / 2, l / 2, 50, '#0a3f93'); etoile(l / 2, l / 2, 22, '#ffc93c')
  g.fillStyle = '#11835a'
  for (let k = 0; k < 4; k++) { g.save(); g.translate(l / 2, l / 2); g.rotate((k * Math.PI) / 2); g.beginPath(); g.ellipse(0, -112, 9, 19, 0, 0, 7); g.fill(); g.restore() }
  g.strokeStyle = 'rgba(20,34,92,.28)'; g.lineWidth = 3; g.strokeRect(0, 0, l, l)
})

const halo = (c) => toile(256, 256, (g, l) => { const d = g.createRadialGradient(l / 2, l / 2, 0, l / 2, l / 2, l / 2); c.forEach(([p, v]) => d.addColorStop(p, v)); g.fillStyle = d; g.fillRect(0, 0, l, l) })

// taille des objets détourés derrière la porte (hauteur, et décalage vers le bas si la photo est coupée)
const TAILLES = { perceuse: 1.15, appareil: 0.92, tente: 1.12, sono: 2.35, tondeuse: 1.75, poussette: 1.85 }

export async function construireRue(canvas, { nuit = false } = {}) {
  const THREE = await import('three')
  const { RoomEnvironment } = await import('three/examples/jsm/environments/RoomEnvironment.js')

  const rendu = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  rendu.outputColorSpace = THREE.SRGBColorSpace
  rendu.toneMapping = THREE.NoToneMapping
  rendu.shadowMap.enabled = true
  rendu.shadowMap.type = THREE.PCFShadowMap
  let finesse = Math.min(window.devicePixelRatio || 1, 1.75)

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 60)
  const pmrem = new THREE.PMREMGenerator(rendu)
  const reflets = pmrem.fromScene(new RoomEnvironment(), 0.04).texture

  const texture = (c, { repete, couleur = false } = {}) => {
    const t = new THREE.CanvasTexture(c)
    t.anisotropy = rendu.capabilities.getMaxAnisotropy()
    if (couleur) t.colorSpace = THREE.SRGBColorSpace
    if (repete) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repete) }
    return t
  }

  /* ---- lumières ---- */
  const ciel = new THREE.HemisphereLight(0xffffff, 0xffffff, 1)
  const soleil = new THREE.DirectionalLight(0xffffff, 1)
  soleil.castShadow = true
  soleil.shadow.mapSize.set(2048, 2048)
  Object.assign(soleil.shadow.camera, { left: -8.5, right: 6, top: 6, bottom: -4.5, near: 1, far: 26 })
  soleil.shadow.bias = -0.0006; soleil.shadow.normalBias = 0.02; soleil.shadow.radius = 5
  scene.add(ciel, soleil, soleil.target)
  soleil.target.position.set(0, 1.8, 0)

  /* ---- le mur et l'embrasure ---- */
  const contour = (k = 0, bas = 0) => { // le tour de l'ouverture, agrandi de k
    const p = new THREE.Path()
    p.moveTo(-RAYON - k, bas); p.lineTo(-RAYON - k, NAISSANCE)
    p.absarc(0, NAISSANCE, RAYON + k, Math.PI, 0, true)
    p.lineTo(RAYON + k, bas); p.closePath()
    return p
  }
  const matMur = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.96, bumpMap: texture(crepi(), { repete: [0.42, 0.42] }), bumpScale: 1.6 })
  const formeMur = new THREE.Shape([[-20, 0], [16, 0], [16, 12], [-20, 12]].map(([x, y]) => new THREE.Vector2(x, y)))
  formeMur.holes.push(contour(0.02))
  const mur = new THREE.Mesh(new THREE.ShapeGeometry(formeMur, 48), matMur)
  mur.receiveShadow = true
  scene.add(mur)

  const matPierre = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.86, bumpMap: matMur.bumpMap, bumpScale: 1.1 })
  const tour = contour().getPoints(40).slice(0, -1)
  const pos = [], idx = []
  tour.forEach((p, i) => { pos.push(p.x, p.y, 0.1, p.x, p.y, -0.42); if (i) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) } })
  const embrasure = new THREE.BufferGeometry()
  embrasure.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); embrasure.setIndex(idx); embrasure.computeVertexNormals()
  const intrados = new THREE.Mesh(embrasure, new THREE.MeshStandardMaterial({ color: 0xead0a6, roughness: 0.9, side: THREE.DoubleSide }))
  intrados.receiveShadow = true
  scene.add(intrados)

  /* ---- l'arc : des pierres taillées, une par une ---- */
  const r = hasard(12)
  const TEINTES = [0xf0d8ae, 0xe7c994, 0xf4e0bd, 0xe2c08a]
  const claveau = (forme) => {
    const g = new THREE.ExtrudeGeometry(forme, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.022, bevelSize: 0.016, bevelOffset: -0.02, bevelSegments: 2, curveSegments: 8 })
    const m = new THREE.Mesh(g, matPierre.clone())
    m.material.color.setHex(TEINTES[(r() * TEINTES.length) | 0])
    m.castShadow = m.receiveShadow = true
    scene.add(m)
  }
  const EP = 0.4, N = 15
  for (let i = 0; i < N; i++) {
    const a = Math.PI - (i / N) * Math.PI, b = Math.PI - ((i + 1) / N) * Math.PI
    const f = new THREE.Shape()
    f.absarc(0, NAISSANCE, RAYON + EP, a, b, true); f.absarc(0, NAISSANCE, RAYON, b, a, false); f.closePath()
    claveau(f)
  }
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
    const h = NAISSANCE / 6, x1 = s * RAYON, x2 = s * (RAYON + EP)
    claveau(new THREE.Shape([[x1, i * h], [x2, i * h], [x2, (i + 1) * h], [x1, (i + 1) * h]].map(([x, y]) => new THREE.Vector2(x, y))))
  }

  /* ---- la faïence autour de l'arc, et son encadrement ---- */
  const LARGE = 1.86, HAUT = 4.18
  const panneau = new THREE.Shape([[-LARGE, 0], [LARGE, 0], [LARGE, HAUT], [-LARGE, HAUT]].map(([x, y]) => new THREE.Vector2(x, y)))
  panneau.holes.push(contour(EP - 0.02))
  const carreaux = new THREE.Mesh(new THREE.ShapeGeometry(panneau, 40), new THREE.MeshStandardMaterial({ map: texture(faience(), { repete: [2.7, 2.7], couleur: true }), roughness: 0.28, envMap: reflets, envMapIntensity: 0.18 }))
  carreaux.position.z = 0.02
  carreaux.receiveShadow = true
  scene.add(carreaux)
  const matCadre = matPierre.clone(); matCadre.color.setHex(0xe9cd9b)
  for (const [x, y, l, h] of [[-LARGE - 0.04, HAUT / 2, 0.11, HAUT + 0.12], [LARGE + 0.04, HAUT / 2, 0.11, HAUT + 0.12], [0, HAUT + 0.06, LARGE * 2 + 0.19, 0.13]]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(l, h, 0.13), matCadre)
    m.position.set(x, y, 0.065); m.castShadow = m.receiveShadow = true
    scene.add(m)
  }
  // un petit toit de tuiles vertes vernissées, comme au-dessus des vieilles portes
  const matTuile = new THREE.MeshStandardMaterial({ color: 0x14845a, roughness: 0.28, envMap: reflets, envMapIntensity: 0.45, side: THREE.DoubleSide })
  const tuiles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.1, 0.112, 0.6, 14, 1, false, -Math.PI / 2, Math.PI), matTuile, 21)
  const o = new THREE.Object3D()
  for (let i = 0; i < 21; i++) { o.position.set(-2.1 + i * 0.21, HAUT + 0.31, 0.27); o.rotation.set(-1.08, 0, 0); o.updateMatrix(); tuiles.setMatrixAt(i, o.matrix) }
  tuiles.castShadow = tuiles.receiveShadow = true
  const planche = new THREE.Mesh(new THREE.BoxGeometry(4.44, 0.07, 0.5), new THREE.MeshStandardMaterial({ color: 0x0e6a48, roughness: 0.5 }))
  planche.position.set(0, HAUT + 0.13, 0.25); planche.castShadow = true
  scene.add(tuiles, planche)

  /* ---- le seuil et la rue ---- */
  const seuil = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.13, 0.72), matCadre)
  seuil.position.set(0, 0.065, 0.3); seuil.castShadow = seuil.receiveShadow = true
  const matRue = new THREE.MeshStandardMaterial({ map: texture(paves(), { repete: [5, 3.2], couleur: true }), roughness: 0.95 })
  const rue = new THREE.Mesh(new THREE.PlaneGeometry(36, 18), matRue) // jusque sous la caméra, même quand elle recule
  rue.rotation.x = -Math.PI / 2; rue.position.set(-2, 0, 9); rue.receiveShadow = true
  scene.add(seuil, rue)

  /* ---- derrière la porte ---- */
  const fond = new THREE.Mesh(new THREE.PlaneGeometry(16, 12), new THREE.MeshBasicMaterial({ color: 0xffffff }))
  fond.position.set(0, 3, -6)
  const matSolDedans = new THREE.MeshBasicMaterial({ map: texture(toile(8, 128, (g, l, h) => { const d = g.createLinearGradient(0, 0, 0, h); d.addColorStop(0, 'rgba(150,175,215,0)'); d.addColorStop(1, 'rgba(110,140,195,.55)'); g.fillStyle = d; g.fillRect(0, 0, l, h) }), { couleur: true }), transparent: true })
  const solDedans = new THREE.Mesh(new THREE.PlaneGeometry(8, 3.4), matSolDedans)
  solDedans.rotation.x = -Math.PI / 2; solDedans.position.set(0, 0.13, -2.1)
  const matObjet = new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false, side: THREE.DoubleSide })
  const objet = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), matObjet)
  objet.visible = false
  const matOmbre = new THREE.MeshBasicMaterial({ map: texture(halo([[0, 'rgba(14,27,80,.62)'], [0.45, 'rgba(14,27,80,.28)'], [1, 'rgba(14,27,80,0)']])), transparent: true, depthWrite: false })
  const ombreObjet = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), matOmbre)
  ombreObjet.rotation.x = -Math.PI / 2; ombreObjet.visible = false
  // la nuit, il y a de la lumière chez le voisin
  const matLampeDedans = new THREE.MeshBasicMaterial({ map: texture(halo([[0, 'rgba(255,214,140,1)'], [0.45, 'rgba(255,176,84,.78)'], [1, 'rgba(255,150,60,0)']]), { couleur: true }), transparent: true, depthWrite: false })
  const lampeDedans = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 6), matLampeDedans)
  lampeDedans.position.set(0, 1.7, -3); lampeDedans.visible = false; lampeDedans.renderOrder = -1
  scene.add(fond, solDedans, lampeDedans, ombreObjet, objet)

  /* ---- les battants et leurs clous ---- */
  const matPorte = new THREE.MeshStandardMaterial({ color: 0x0b5fd0, roughness: 0.5, bumpMap: texture(bois(), { repete: [1, 0.3] }), bumpScale: 2.4, envMap: reflets, envMapIntensity: 0.12 })
  const matFer = new THREE.MeshStandardMaterial({ color: 0x151b38, roughness: 0.36, metalness: 0.75, envMap: reflets, envMapIntensity: 0.9 })
  const dessin = clous(ACCUEIL)
  const geoClou = new THREE.SphereGeometry(1, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2); geoClou.rotateX(Math.PI / 2)
  const cibles = []
  const heurtoirs = []
  const battant = (s) => { // s = -1 : gauche, 1 : droit
    const pivot = new THREE.Group()
    pivot.position.set(s * (RAYON - 0.005), 0.13, -0.16)
    const f = new THREE.Shape()
    f.moveTo(0, 0); f.lineTo(-s * 0.992, 0); f.lineTo(-s * 0.992, NAISSANCE + RAYON - 0.135)
    f.absarc(-s * 1, NAISSANCE - 0.13, RAYON - 0.005, Math.PI / 2, s > 0 ? 0 : Math.PI, s > 0)
    f.closePath()
    const bois3d = new THREE.Mesh(new THREE.ExtrudeGeometry(f, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.01, bevelOffset: -0.01, bevelSegments: 2, curveSegments: 28 }), matPorte)
    bois3d.castShadow = bois3d.receiveShadow = true
    pivot.add(bois3d)
    const placer = (liste, taille) => {
      const m = new THREE.InstancedMesh(geoClou, matFer, liste.length)
      liste.forEach(([x, y], i) => { o.rotation.set(0, 0, 0); o.position.set(-s * (x / 100), (330 - y) / 100 - 0.13, 0.082); o.scale.set(taille, taille, taille * 0.8); o.updateMatrix(); m.setMatrixAt(i, o.matrix) })
      pivot.add(m)
    }
    // le repère de clous.js part du gond pour le battant gauche ; le droit est son reflet
    placer(dessin.fins, 0.0185); placer(dessin.gros, 0.043)
    const poser = (x, y, t, voix) => {
      const h = new THREE.Group()
      h.position.set(-s * x, y, 0.085)
      const rosace = new THREE.Mesh(new THREE.CylinderGeometry(t * 0.55, t * 0.66, 0.03, 8), matFer); rosace.rotation.x = Math.PI / 2
      const bouton = new THREE.Mesh(geoClou, matFer); bouton.scale.setScalar(t * 0.36); bouton.position.z = 0.015
      const anneau = new THREE.Group(); anneau.position.z = 0.045
      const tore = new THREE.Mesh(new THREE.TorusGeometry(t, t * 0.17, 12, 32), matFer); tore.position.y = -t * 0.92; tore.castShadow = true
      const bille = new THREE.Mesh(new THREE.SphereGeometry(t * 0.3, 14, 10), matFer); bille.position.y = -t * 1.92; bille.castShadow = true
      anneau.add(tore, bille)
      const zone = new THREE.Mesh(new THREE.SphereGeometry(t * 2.1, 8, 6), new THREE.MeshBasicMaterial({ visible: false })); zone.position.y = -t
      zone.userData.voix = voix
      h.add(rosace, bouton, anneau, zone)
      pivot.add(h)
      cibles.push(zone)
      heurtoirs[voix] = { anneau, t0: -1 }
    }
    poser(0.8, 1.66, 0.105, s < 0 ? 0 : 1)
    if (s > 0) poser(0.8, 0.98, 0.066, 2) // le troisième, plus bas : celui des enfants
    scene.add(pivot)
    return pivot
  }
  const gauche = battant(-1), droite = battant(1)
  const bouclier = new THREE.Mesh(new THREE.PlaneGeometry(2, 3.3), new THREE.MeshBasicMaterial({ visible: false })) // toute la porte se clique
  bouclier.position.set(0, 1.65, 0.12); bouclier.userData.voix = -1
  scene.add(bouclier)

  /* ---- la bougainvillée ---- */
  const feuille = (l, h, pli, n = 1, ecart = 0) => { // une feuille ovale pliée sur sa nervure, répétée n fois autour d'un cœur
    const profil = [[0, 0], [0.62, 0.22], [1, 0.5], [0.72, 0.8], [0, 1]]
    const pts = [], ind = []
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2, c = Math.cos(a), d = Math.sin(a), base = pts.length / 3
      const poser = (x, y, z) => { const yy = ecart + y; pts.push(x * c - yy * d, x * d + yy * c, z) }
      profil.forEach(([w, y]) => { poser(0, y * h * 2 - (n > 1 ? 0 : h), y * y * pli * 0.8); poser(w * l, y * h * 2 - (n > 1 ? 0 : h), w * pli + y * y * pli * 0.8); poser(-w * l, y * h * 2 - (n > 1 ? 0 : h), w * pli + y * y * pli * 0.8) })
      for (let i = 0; i < profil.length - 1; i++) { const m = base + i * 3, q = m + 3; ind.push(m, m + 1, q, m + 1, q + 1, q, m, q, m + 2, m + 2, q, q + 2) }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); g.setIndex(ind); g.computeVertexNormals()
    return g
  }
  const geoBractee = feuille(0.52, 0.52, 0.3, 3, 0.04), geoVerte = feuille(0.42, 1, 0.16)
  const matFleur = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75, side: THREE.DoubleSide })
  const matVert = matFleur.clone()
  const ROSES = [0xd11b6c, 0xe33b87, 0xf0609f, 0xbd1560, 0xe8428a], VERTS = [0x2f7d4a, 0x3f9458, 0x24693f]
  const branches = []
  const coul = new THREE.Color()
  const branche = (points, fleurs, ampleur) => {
    const courbe = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)))
    const groupe = new THREE.Group()
    const tige = new THREE.Mesh(new THREE.TubeGeometry(courbe, 24, 0.012, 5), new THREE.MeshStandardMaterial({ color: 0x6b4a33, roughness: 0.9 }))
    tige.castShadow = true
    const semer = (geo, mat, n, taille, couleurs) => {
      const m = new THREE.InstancedMesh(geo, mat, n)
      for (let i = 0; i < n; i++) {
        const t = r() ** 0.75, p = courbe.getPoint(t)
        const e = ampleur * (0.25 + Math.sin(Math.PI * Math.min(1, t * 1.05)) * 0.9)
        o.position.set(p.x + (r() - 0.5) * 2 * e, p.y + (r() - 0.5) * 1.7 * e, p.z + (r() - 0.35) * e * 0.9)
        o.rotation.set((r() - 0.5) * 2.2, (r() - 0.5) * 2.2, r() * 6.3); o.scale.setScalar(taille * (0.65 + r() * 0.75)); o.updateMatrix()
        m.setMatrixAt(i, o.matrix); m.setColorAt(i, coul.setHex(couleurs[(r() * couleurs.length) | 0]))
      }
      m.castShadow = true; m.receiveShadow = true
      groupe.add(m)
    }
    semer(geoVerte, matVert, Math.round(fleurs * 0.42), 0.085, VERTS)
    semer(geoBractee, matFleur, fleurs, 0.094, ROSES)
    groupe.add(tige)
    // la branche se balance autour de son point d'attache
    const [ax, ay, az] = points[0]
    groupe.position.set(ax, ay, az)
    groupe.children.forEach((c) => { c.position.x -= ax; c.position.y -= ay; c.position.z -= az })
    groupe.userData.phase = r() * 6
    scene.add(groupe)
    branches.push(groupe)
  }
  branche([[3.6, 5.6, 0.25], [2.7, 5.25, 0.4], [1.7, 4.95, 0.62], [0.75, 4.78, 0.66], [0.1, 4.45, 0.62]], 330, 0.34)
  branche([[3.7, 5.3, 0.25], [2.9, 4.8, 0.42], [2.35, 4.1, 0.5], [2.1, 3.2, 0.46], [2.18, 2.35, 0.4]], 380, 0.34)
  branche([[4, 4.9, 0.2], [3.3, 4.2, 0.4], [2.9, 3.3, 0.46], [2.75, 2.3, 0.42], [2.95, 1.4, 0.36]], 360, 0.36)
  branche([[4.4, 5.4, 0.2], [3.9, 4.4, 0.35], [3.7, 3.2, 0.4], [3.6, 2.1, 0.4]], 300, 0.42)
  branche([[3.1, 5.7, 0.2], [2.2, 5.5, 0.5], [1.2, 5.35, 0.7]], 220, 0.32)
  { // quelques bractées tombées sur les pavés
    const m = new THREE.InstancedMesh(geoBractee, matFleur, 34)
    for (let i = 0; i < 34; i++) { o.position.set(0.9 + r() * 3.4, 0.02 + r() * 0.012, 0.75 + r() * 2.1); o.rotation.set(-Math.PI / 2 + (r() - 0.5) * 0.4, (r() - 0.5) * 0.4, r() * 6); o.scale.setScalar(0.06 + r() * 0.03); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, coul.setHex(ROSES[(r() * 5) | 0])) }
    m.castShadow = m.receiveShadow = true
    scene.add(m)
  }

  /* ---- la lanterne ---- */
  const lanterne = new THREE.Group()
  const matVerre = new THREE.MeshStandardMaterial({ color: 0xfff1c9, roughness: 0.2, emissive: 0xffb63d, emissiveIntensity: 0 })
  const verre = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.1, 0.32, 6), matVerre)
  const toit = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.17, 6), matFer); toit.position.y = 0.245
  const socle = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.08, 0.05, 6), matFer); socle.position.y = -0.185
  const barreaux = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.009, 0.009, 0.34, 5), matFer, 6)
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.position.set(Math.sin(a) * 0.122, 0, Math.cos(a) * 0.122); o.updateMatrix(); barreaux.setMatrixAt(i, o.matrix) }
  const potence = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0.33, 0], [0, 0.46, -0.03], [0, 0.52, -0.2], [0, 0.4, -0.4]].map((p) => new THREE.Vector3(...p))), 20, 0.014, 6), matFer)
  lanterne.add(verre, toit, socle, barreaux, potence)
  lanterne.children.forEach((c) => { c.castShadow = c !== verre })
  lanterne.position.set(-2.3, 3.05, 0.42); lanterne.scale.setScalar(1.25)
  const lampe = new THREE.PointLight(0xffa24a, 0, 11, 1.25); lampe.position.set(-2.15, 2.95, 1.5)
  const lueur = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture(halo([[0, 'rgba(255,214,130,.9)'], [0.16, 'rgba(255,180,80,.42)'], [0.5, 'rgba(255,150,60,.1)'], [1, 'rgba(255,140,40,0)']]), { couleur: true }), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }))
  lueur.position.set(-2.3, 3.05, 0.75); lueur.scale.setScalar(2.6)
  scene.add(lanterne, lampe, lueur)

  /* ---- l'arbre d'en face : on ne le voit pas, seule son ombre bouge sur le mur ---- */
  const arbre = new THREE.Group()
  const matInvisible = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide })
  const versSoleil = new THREE.Vector3(-0.47, 0.56, 0.68).normalize()
  soleil.position.copy(soleil.target.position).addScaledVector(versSoleil, 13)
  const geoOmbre = feuille(0.38, 1, 0.1)
  const rameau = (x0, y0, x1, y1, n) => {
    const g = new THREE.Group(), base = new THREE.Vector3(x0, y0, 0).addScaledVector(versSoleil, 5.2)
    g.position.copy(base)
    const m = new THREE.InstancedMesh(geoOmbre, matInvisible, n)
    const dx = x1 - x0, dy = y1 - y0, lg = Math.hypot(dx, dy), nx = -dy / lg, ny = dx / lg
    for (let i = 0; i < n; i++) {
      const t = (i + 0.4) / n, cote = i % 2 ? 1 : -1, arc = Math.sin(t * Math.PI) * 0.35
      const e = cote * (0.13 + r() * 0.12)
      o.position.set(dx * t + nx * (arc + e), dy * t + ny * (arc + e), (r() - 0.5) * 0.7)
      o.rotation.set((r() - 0.5) * 0.7, (r() - 0.5) * 0.7, Math.atan2(dy, dx) - Math.PI / 2 - cote * (0.75 + r() * 0.35)); o.scale.setScalar(0.17 + r() * 0.1); o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
    }
    m.castShadow = true; m.frustumCulled = false
    const tige = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0, 0], [dx * 0.5 + nx * 0.35, dy * 0.5 + ny * 0.35, 0], [dx, dy, 0]].map((p) => new THREE.Vector3(...p))), 14, 0.018, 4), matInvisible)
    tige.castShadow = true; tige.frustumCulled = false
    g.add(m, tige); g.userData.phase = r() * 6
    arbre.add(g)
  }
  rameau(-8.4, 5.4, -4.6, 3.3, 34); rameau(-7.6, 5.8, -3.1, 4.4, 38); rameau(-8.2, 4.2, -5.9, 1.5, 28); rameau(-5.6, 5.9, -1.6, 4.9, 32); rameau(-6.4, 5.2, -4, 2, 30); rameau(-3.4, 5.9, -0.6, 4.1, 26)
  scene.add(arbre)

  // fenêtre presque carrée : on voit plus loin à droite, la bougainvillée continue le long du mur au lieu de flotter
  const dejaLa = branches.length
  branche([[8.9, 5.75, 0.2], [7.3, 5.4, 0.36], [5.9, 5.6, 0.42], [4.6, 5.3, 0.42], [3.4, 5.5, 0.3]], 460, 0.4)
  branche([[8.4, 5.6, 0.2], [7, 5, 0.36], [5.8, 4.75, 0.42], [4.9, 4.1, 0.42], [4.4, 3.2, 0.4]], 380, 0.38)
  const auLoin = branches.slice(dejaLa)

  /* ---- jour / nuit ---- */
  let nuitActuelle = nuit
  const appliquerNuit = (n) => {
    ciel.color.setHex(n ? 0x4a68c8 : 0xd6e4ff); ciel.groundColor.setHex(n ? 0x27357a : 0xf3f3ff); ciel.intensity = n ? 1.05 : 2.42
    soleil.color.setHex(n ? 0x9db8ff : 0xfff6e4); soleil.intensity = n ? 0.6 : 1.72
    lampe.intensity = n ? 5.4 : 0; matVerre.emissiveIntensity = n ? 1.5 : 0; lueur.material.opacity = n ? 0.8 : 0
    fond.material.color.setHex(n ? 0x101b4b : 0xffffff)
    lampeDedans.visible = n
    matObjet.color.setHex(n ? 0xdfe6ff : 0xffffff)
    scene.background = new THREE.Color(n ? 0x101b4b : 0xffffff)
  }
  appliquerNuit(nuit)

  /* ---- ce qu'on montre derrière la porte ---- */
  const chargeur = new THREE.TextureLoader()
  const images = new Map()
  const charger = (src) => {
    if (!images.has(src)) images.set(src, new Promise((ok) => chargeur.load(src, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; ok(t) }, undefined, () => ok(null))))
    return images.get(src)
  }
  /** `detoure` : l'objet découpé se pose sur le sol ; sinon la photo remplit l'embrasure. */
  const montrer = async ({ detoure, photo }) => {
    const t = await charger(detoure || photo || '')
    if (!t) { objet.visible = ombreObjet.visible = false; return }
    const prop = t.image.width / t.image.height
    t.repeat.set(1, 1); t.offset.set(0, 0)
    if (detoure) {
      const nom = detoure.split('/').pop().split('.')[0]
      let h = TAILLES[nom] || 1.5, l = h * prop
      if (l > 1.9) { h *= 1.9 / l; l = 1.9 }
      objet.scale.set(l, h, 1); objet.position.set(0, 0.13 + h / 2, -1.45)
      ombreObjet.visible = true; ombreObjet.scale.set(l * 1.35, 0.7, 1); ombreObjet.position.set(0, 0.14, -1.42)
    } else {
      const L = 2.7, H = 4.2 // la photo couvre l'ouverture jusqu'au seuil, recadrée sans être déformée
      if (prop > L / H) { t.repeat.set(L / H / prop, 1); t.offset.set((1 - L / H / prop) / 2, 0) } else { t.repeat.set(1, prop / (L / H)); t.offset.set(0, (1 - prop / (L / H)) / 2) }
      objet.scale.set(L, H, 1); objet.position.set(0, 1.6, -1.2); ombreObjet.visible = false
    }
    solDedans.visible = !!detoure
    if (document.documentElement.dir === 'rtl') objet.scale.x *= -1 // la photo, elle, ne doit pas être en miroir
    matObjet.map = t; matObjet.needsUpdate = true; objet.visible = true
  }

  /* ---- la caméra ---- */
  const vue = { l: 1, h: 1, x: 0, y: 2.4, z: 10 }
  // en arabe, le texte est à droite : toute la rue est en miroir (les fleurs restent du côté opposé au texte)
  const miroir = document.documentElement.dir === 'rtl'
  const sens = miroir ? 1 : -1
  if (miroir) scene.scale.x = -1
  let place = { etroit: false, titre: 0, colonne: 0, bas: 0.42 }
  /**
   * `etroit` : le texte est au-dessus de la porte (téléphone, fenêtre carrée) et finit à `bas`, en part de la hauteur : la porte
   * (5,75 avec son toit) prend la place qui reste. Sinon `titre` et `colonne` disent où finit le texte, en part de la largeur :
   * on recule jusqu'à ce que la lanterne (5,24 du bord) et les carreaux (4,62) soient à côté, jamais dessous.
   */
  const cadrer = (nouvelle) => {
    if (nouvelle) place = nouvelle
    const l = canvas.clientWidth || 1, h = canvas.clientHeight || 1
    vue.l = l; vue.h = h
    rendu.setPixelRatio(finesse); rendu.setSize(l, h, false)
    camera.aspect = l / h; camera.updateProjectionMatrix()
    const { etroit } = place
    const largeur = Math.max(5.55 * camera.aspect, 4.62 / (1 - Math.min(0.6, place.colonne)), 5.24 / (1 - Math.min(0.6, place.titre)))
    const hauteur = etroit ? Math.min(12.5, Math.max(6.6, 5.75 / Math.max(0.1, 0.985 - place.bas))) : largeur / camera.aspect // mur visible
    vue.z = hauteur / 2 / Math.tan((camera.fov * Math.PI) / 360)
    vue.x = etroit ? 0 : sens * Math.min(3, (hauteur * camera.aspect) / 2 - 2.62)
    vue.y = hauteur / 2 - (etroit ? 0.55 : 0.42)
    auLoin.forEach((b) => { b.visible = (hauteur * camera.aspect) / 2 - Math.abs(vue.x) > 3.2 })
    return h / hauteur // pixels pour une unité de mur : la taille de la porte à l'écran
  }
  cadrer()

  const rayon = new THREE.Raycaster(), pointeur = new THREE.Vector2()
  /** Le heurtoir (0, 1, 2) ou la porte (-1) sous ce point de l'écran ; null si on est à côté. */
  const viser = (clientX, clientY) => {
    const b = canvas.getBoundingClientRect()
    pointeur.set(((clientX - b.left) / b.width) * 2 - 1, -((clientY - b.top) / b.height) * 2 + 1)
    rayon.setFromCamera(pointeur, camera)
    const t = rayon.intersectObjects([...cibles, bouclier])[0]
    return t ? t.object.userData.voix : null
  }

  const v3 = new THREE.Vector3()
  /** Où tombe un point de la scène sur l'écran (pixels, dans la toile). */
  const projeter = (x, y, z) => { v3.set(x, y, z).project(camera); return [((v3.x + 1) / 2) * vue.l, ((1 - v3.y) / 2) * vue.h] }

  /**
   * Dessine une image. `p` : avancée du défilement (0 : devant la porte, 1 : on l'a passée) ;
   * `ouvre` : ouverture demandée en frappant (0 à 1) ; `mx, my` : souris (-1 à 1) ; `t` : temps en ms (null : image fixe).
   */
  const rendre = ({ p = 0, ouvre = 0, mx = 0, my = 0, t = null }) => {
    const e = adoucir(borne(p))
    camera.position.set(lerp(vue.x, 0, adoucir(borne(p / 0.6))) + mx * 0.1 * (1 - e), lerp(vue.y, 1.72, adoucir(borne(p / 0.72))) - my * 0.07 * (1 - e), lerp(vue.z, -1.3, e))
    const angle = Math.max(ouvre * 0.87, adoucir(borne((p - 0.06) / 0.4))) * 1.72
    gauche.rotation.y = angle; droite.rotation.y = -angle
    matObjet.opacity = 1 - borne((p - 0.5) / 0.2); matSolDedans.opacity = (nuitActuelle ? 0.35 : 1) * (1 - borne((p - 0.6) / 0.2)); matOmbre.opacity = matLampeDedans.opacity = matObjet.opacity
    if (t !== null) {
      const s = t / 1000
      branches.forEach((b) => { b.rotation.z = Math.sin(s * 0.7 + b.userData.phase) * 0.018; b.rotation.x = Math.sin(s * 0.9 + b.userData.phase) * 0.02 })
      arbre.children.forEach((g) => { g.rotation.z = Math.sin(s * 0.62 + g.userData.phase) * 0.05 + Math.sin(s * 1.7 + g.userData.phase) * 0.014 })
      heurtoirs.forEach((h) => {
        const d = (t - h.t0) / 1000
        h.anneau.rotation.x = h.t0 > 0 && d < 0.5 ? -Math.max(0, Math.sin((d / 0.2) * Math.PI)) * 0.75 * (d < 0.4 ? 1 : 0) : 0
      })
      if (nuitActuelle) lampe.intensity = 5.4 + Math.sin(s * 9) * 0.14 + Math.sin(s * 23) * 0.1
    }
    rendu.render(scene, camera)
  }

  return {
    rendre, cadrer, viser, montrer, projeter,
    frapper: (voix, t) => { const h = heurtoirs[voix < 0 ? 1 : voix]; if (h) h.t0 = t },
    nuit: (n) => { nuitActuelle = n; appliquerNuit(n) },
    /** Ordinateur ou téléphone lent : moins de points, puis des ombres fixes. */
    alleger: (niveau) => { finesse = niveau > 1 ? 0.85 : 1; if (niveau > 1) { soleil.shadow.autoUpdate = false; soleil.shadow.needsUpdate = true } cadrer() },
    detruire: () => {
      scene.traverse((m) => {
        m.geometry?.dispose?.()
        ;[].concat(m.material || []).forEach((k) => { k.map?.dispose(); k.bumpMap?.dispose(); k.dispose?.() })
        m.dispose?.()
      })
      images.forEach((pr) => pr.then((t) => t?.dispose()))
      reflets.dispose(); pmrem.dispose(); rendu.dispose(); rendu.forceContextLoss()
    },
  }
}
