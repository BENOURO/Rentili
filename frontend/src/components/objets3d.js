/*
  Trois objets à louer, construits en code (aucun fichier 3D à télécharger) : tente, appareil photo, perceuse.
  Style « jouet » aux couleurs de RENTILI. Chacun tient dans un cube d'environ 2,4 unités, centré sur l'origine.
*/
export function construireObjets(THREE) {
  const mat = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.45, clearcoat: 0.6, clearcoatRoughness: 0.3, ...o })
  const metal = (color = 0xb9bec8) => new THREE.MeshStandardMaterial({ color, metalness: 0.85, roughness: 0.28 })

  // ---------- tente ----------
  const tente = new THREE.Group()
  const triangle = new THREE.Shape([new THREE.Vector2(-1.15, 0), new THREE.Vector2(1.15, 0), new THREE.Vector2(0, 1.35)])
  const toile = new THREE.ExtrudeGeometry(triangle, { depth: 1.9, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 3 })
  toile.translate(0, 0, -0.95)
  tente.add(new THREE.Mesh(toile, mat(0xe07a50)))
  const porteForme = new THREE.Shape([new THREE.Vector2(-0.5, 0), new THREE.Vector2(0.5, 0), new THREE.Vector2(0, 0.85)])
  const porte = new THREE.Mesh(new THREE.ShapeGeometry(porteForme), mat(0x6e2a12, { side: THREE.DoubleSide }))
  porte.position.set(0, 0.02, 1.0)
  const rabat = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0.5, 0), new THREE.Vector2(0, 0.85)])),
    mat(0xffe7a8, { side: THREE.DoubleSide }))
  rabat.position.set(0, 0.02, 1.01)
  rabat.rotation.y = -0.6
  const faite = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.2, 12), metal(0x1d2433))
  faite.rotation.x = Math.PI / 2
  faite.position.y = 1.37
  const tapis = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.55, 0.06, 48), mat(0xf1eadd, { roughness: 0.9, clearcoat: 0 }))
  tapis.position.y = -0.03
  tente.add(porte, rabat, faite, tapis)
  ;[-1, 1].forEach((sens) => {
    const piquet = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.6, 8), metal(0x1d2433))
    piquet.position.set(0, 0.8, sens * 1.02)
    tente.add(piquet)
  })
  tente.position.y = -0.62

  // ---------- appareil photo ----------
  const appareil = new THREE.Group()
  const corpsForme = new THREE.Shape()
  const W = 1.15, H = 0.72, R = 0.18
  corpsForme.moveTo(-W + R, -H); corpsForme.lineTo(W - R, -H); corpsForme.quadraticCurveTo(W, -H, W, -H + R)
  corpsForme.lineTo(W, H - R); corpsForme.quadraticCurveTo(W, H, W - R, H); corpsForme.lineTo(-W + R, H)
  corpsForme.quadraticCurveTo(-W, H, -W, H - R); corpsForme.lineTo(-W, -H + R); corpsForme.quadraticCurveTo(-W, -H, -W + R, -H)
  const corps = new THREE.ExtrudeGeometry(corpsForme, { depth: 0.8, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.06, bevelSegments: 5 })
  corps.translate(0, 0, -0.4)
  appareil.add(new THREE.Mesh(corps, mat(0x1d2433, { roughness: 0.6 })))
  const cuir = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.62, 0.02), mat(0x2c3444, { roughness: 0.95, clearcoat: 0 }))
  cuir.position.set(0, -0.12, 0.49)
  const bosse = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.36, 0.7), mat(0x1d2433, { roughness: 0.6 }))
  bosse.position.set(0, 0.86, 0)
  const flash = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.04), mat(0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.25 }))
  flash.position.set(0, 0.88, 0.37)
  const declencheur = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.12, 24), mat(0xc4552b))
  declencheur.position.set(0.78, 0.8, 0.1)
  const objectif = new THREE.Group()
  const fut = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.6, 0.62, 48), metal(0x3a3f4a))
  fut.rotation.x = Math.PI / 2
  const bague = new THREE.Mesh(new THREE.TorusGeometry(0.57, 0.05, 16, 64), mat(0xc4552b))
  bague.position.z = 0.18
  const verre = new THREE.Mesh(new THREE.CircleGeometry(0.43, 48),
    new THREE.MeshPhysicalMaterial({ color: 0x1b2a44, roughness: 0.05, metalness: 0.2, clearcoat: 1, emissive: 0x2b4a7a, emissiveIntensity: 0.25 }))
  verre.position.z = 0.32
  const reflet = new THREE.Mesh(new THREE.CircleGeometry(0.1, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 }))
  reflet.position.set(-0.15, 0.15, 0.33)
  objectif.add(fut, bague, verre, reflet)
  objectif.position.set(0, -0.06, 0.78)
  appareil.add(cuir, bosse, flash, declencheur, objectif)

  // ---------- perceuse ----------
  const perceuse = new THREE.Group()
  const vert = mat(0x4c7a39), encre = mat(0x1d2433, { roughness: 0.7 })
  const moteur = new THREE.Mesh(new THREE.CapsuleGeometry(0.4, 1.25, 12, 32), vert)
  moteur.rotation.z = Math.PI / 2
  moteur.position.set(-0.1, 0.55, 0)
  const capot = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.1, 32), encre)
  capot.rotation.z = Math.PI / 2
  capot.position.set(-1.0, 0.55, 0)
  const poignee = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.15, 0.5), encre)
  poignee.position.set(-0.25, -0.15, 0)
  poignee.rotation.z = -0.18
  const gachette = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.26, 0.16), mat(0xc4552b))
  gachette.position.set(0.05, 0.12, 0)
  const batterie = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.36, 0.72), vert)
  batterie.position.set(-0.35, -0.83, 0)
  const temoin = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 0.02), mat(0xffe7a8, { emissive: 0xffe7a8, emissiveIntensity: 0.6 }))
  temoin.position.set(-0.35, -0.8, 0.37)
  const mandrin = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.42, 32), metal())
  mandrin.rotation.z = Math.PI / 2
  mandrin.position.set(0.85, 0.55, 0)
  const meche = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.02, 0.9, 16), metal(0xd8dce3))
  meche.rotation.z = Math.PI / 2
  meche.position.set(1.48, 0.55, 0)
  perceuse.add(moteur, capot, poignee, gachette, batterie, temoin, mandrin, meche)
  perceuse.position.set(-0.15, 0.05, 0)

  // chaque objet dans un support : on le fait tourner et grandir sans toucher à sa position interne
  const support = (o) => { const g = new THREE.Group(); g.add(o); g.visible = false; return g }
  return { tente: support(tente), appareil: support(appareil), perceuse: support(perceuse) }
}
