import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../api/client'
import { construireCarte, phraseCarte } from './carteTunisie'
import { construireObjets } from './objets3d'
import { Calculette, RechercheVive } from './AccueilOutils'
import { basculerSon, jouerCarillon, useSon } from './son'
import { traduire, useLangue, useT } from '../i18n'
import './AccueilScene.css'

/*
  Accueil en mouvement : le logo RENTILI en 3D (tuile terracotta + clé blanche en relief)
  tourne au fil du défilement. Les grands titres passent derrière lui, chaque chapitre
  a sa couleur, et les six vrais objets du catalogue sortent du logo pour tourner autour.
*/

// démonstration, utilisée seulement si le catalogue est vide ou injoignable
const OBJETS_DEMO = [
  { photo: 'perceuse', nom: 'Perceuse 18V', ville: 'Tunis', prix: 15, cherche: 'Perceuse' },
  { photo: 'tente', nom: 'Tente 4 places', ville: 'Tunis', prix: 25, cherche: 'Tente' },
  { photo: 'appareil', nom: 'Canon EOS', ville: 'Sfax', prix: 40, cherche: 'Canon' },
  { photo: 'sono', nom: 'Sono 300 W', ville: 'Sousse', prix: 60, cherche: 'Sono' },
  { photo: 'tondeuse', nom: 'Tondeuse', ville: 'Nabeul', prix: 20, cherche: 'Tondeuse' },
  { photo: 'poussette', nom: 'Poussette', ville: 'Monastir', prix: 10, cherche: 'Poussette' },
].map((o) => ({ ...o, src: `/accueil/${o.photo}.jpg` }))

const prixTexte = (v) => Number(v).toLocaleString('fr-FR', { maximumFractionDigits: 2 })

// phrase du chapitre « Tout se loue », calculée sur tout le catalogue
function phraseCatalogue(a, t) {
  const fin = t("Ce qui dort chez l'un sert à l'autre dès demain.")
  if (!a || !a.total) return `${t('Perceuse, tente, appareil photo, sono…')} ${fin}`
  const objets = a.total > 1 ? t('{n} objets à louer', { n: a.total }) : t('1 objet à louer')
  const villes = !a.villes ? '' : a.villes > 1 ? t(' dans {n} villes', { n: a.villes }) : t(' dans 1 ville')
  const prix = Number(a.prix_min) === Number(a.prix_max)
    ? t(', à {p} DT la journée.', { p: prixTexte(a.prix_min) })
    : t(', de {min} à {max} DT la journée.', { min: prixTexte(a.prix_min), max: prixTexte(a.prix_max) })
  return `${objets}${villes}${prix} ${fin}`
}

// objets montrés en cartes : les vedettes du vrai catalogue, sinon la démonstration
const versCartes = (a) => (a?.vedettes?.length
  ? a.vedettes.map((v) => ({ id: v.id, nom: v.titre, ville: v.ville, prix: prixTexte(v.prix_jour), src: v.photo }))
  : OBJETS_DEMO)

// pose par chapitre : x (−1 gauche … 1 droite), y, échelle du logo (s), cartes visibles (c), carte de Tunisie (m),
// objet 3D qui remplace le logo (o) : la tente de l'exemple de prix, l'appareil photo, la perceuse
const POSES = [
  { x: 0, y: -0.05, s: 1.25, c: 0, m: 0 },
  { x: 0.62, y: 0.05, s: 0.78, c: 1, m: 0 },
  { x: 0.9, y: 0, s: 0.001, c: 0, m: 1 }, // le logo s'efface, la Tunisie apparaît
  { x: 1, y: -0.05, s: 0.001, c: 0, m: 0, o: 'tente' },
  { x: -1, y: 0, s: 0.001, c: 0, m: 0, o: 'appareil' },
  { x: 1, y: 0.05, s: 0.001, c: 0, m: 0, o: 'perceuse' },
]
const NOMS_OBJETS = ['tente', 'appareil', 'perceuse']

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const melange = (a, b, t) => {
  const x = hex(a), y = hex(b)
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(',')})`
}
const adoucir = (t) => t * t * (3 - 2 * t)
const borne = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const lerp = (a, b, t) => a + (b - a) * t

function Titre({ lignes, cote, refEl, niveau = 'h2', cache }) {
  const Balise = niveau
  return (
    <Balise className={`ax-titre ${cote}`} ref={refEl}>
      {cache && <span className="ax-cache">{cache}</span>}
      <span className="calque plein" aria-hidden={cache ? 'true' : undefined}>{lignes.map((l) => <span key={l}>{l}</span>)}</span>
      <span className="calque contour" aria-hidden="true">{lignes.map((l) => <span key={l}>{l}</span>)}</span>
    </Balise>
  )
}

export default function AccueilScene({ cta, publier }) {
  const navigate = useNavigate()
  // ouvre la vraie annonce de l'objet (cherchée au moment du clic), sinon la liste des objets
  const [apercu, setApercu] = useState(null)
  const son = useSon()
  const t = useT()
  const langue = useLangue()
  const ouvrirAnnonce = useCallback(async (objet) => {
    if (objet.filtreVille) { navigate(`/annonces?ville=${encodeURIComponent(objet.filtreVille)}`); return }
    if (objet.id) { navigate(`/annonces/${objet.id}`); return }
    try {
      const data = await api(`/reservations/annonces/?search=${encodeURIComponent(objet.cherche)}`)
      const id = data?.results?.[0]?.id
      navigate(id ? `/annonces/${id}` : '/annonces')
    } catch {
      navigate('/annonces')
    }
  }, [navigate])
  const ouvrir = useRef(ouvrirAnnonce) // lu par la scène 3D, qui ne se reconstruit pas
  useEffect(() => { ouvrir.current = ouvrirAnnonce }, [ouvrirAnnonce])
  const CHAPITRES = [
    {
      fond: '#C4552B', encre: '#FFE7A8', cote: 'centre', niveau: 'h1',
      titre: ['Rentili'], cache: t("RENTILI, location d'objets entre particuliers en Tunisie"),
      bloc: (
        <>
          <span className="ax-num">{t("Location d'objets entre particuliers · Tunisie")}</span>
          <p>{t('Louez tout, partout, à tout moment. Perceuse, tente, appareil photo ou sono : le prix par jour et la caution sont affichés avant toute demande.')}</p>
          <RechercheVive />
          <Link className="ax-btn" to={cta.to}>{cta.label}</Link>
        </>
      ),
    },
    {
      fond: '#1D2433', encre: '#F1EADD', cote: 'gauche',
      titre: [t('Tout'), t('se loue.')],
      bloc: (
        <>
          <span className="ax-num">01 / 05</span>
          <p>{phraseCatalogue(apercu, t)}</p>
          <Link className="ax-lien" to="/annonces">{t('Parcourir les objets')} →</Link>
          <span className="ax-indice">{t('Cliquez sur un objet pour voir son annonce')}</span>
          <span className="ax-clavier">
            {versCartes(apercu).map((o) => (
              <button type="button" key={o.id || o.photo} onClick={() => ouvrirAnnonce(o)}>{t('{nom}, {p} DT par jour', { nom: o.nom, p: o.prix })}</button>
            ))}
          </span>
        </>
      ),
    },
    {
      fond: '#1C4A5A', encre: '#F8F4EC', cote: 'gauche',
      titre: [t('Partout'), t('en Tunisie.')],
      bloc: (
        <>
          <span className="ax-num">02 / 05</span>
          <p>{phraseCarte(apercu, t)}</p>
          <span className="ax-clavier">
            {(apercu?.par_ville || []).map((v) => (
              <button type="button" key={v.ville} onClick={() => ouvrirAnnonce({ filtreVille: v.ville })}>{t('Objets à {ville} ({n})', { ville: v.ville, n: v.n })}</button>
            ))}
          </span>
        </>
      ),
    },
    {
      fond: '#4C7A39', encre: '#F8F4EC', cote: 'gauche',
      titre: [t('Payez'), t('les jours,'), t("pas l'objet.")],
      bloc: (
        <>
          <span className="ax-num">03 / 05</span>
          <Calculette prix={25} />
        </>
      ),
    },
    {
      fond: '#F1EADD', encre: '#A8441F', cote: 'droite',
      fondSombre: '#221C17', encreSombre: '#F08A5D', // en mode sombre, pas de grand aplat beige éblouissant
      titre: [t('Trois étapes.'), t('Zéro avance.')],
      bloc: (
        <>
          <span className="ax-num">04 / 05</span>
          <ol className="ax-etapes">
            <li><b>01</b> {t("Créez votre compte, c'est gratuit.")}</li>
            <li><b>02</b> {t('Choisissez vos dates, envoyez la demande.')}</li>
            <li><b>03</b> {t('Utilisez, rendez, laissez un avis.')}</li>
          </ol>
          <p className="ax-petit">{t("Rien n'est payé tant que le propriétaire n'a pas accepté.")}</p>
        </>
      ),
    },
    {
      fond: '#A8441F', encre: '#FFE7A8', cote: 'gauche',
      titre: [t('Votre'), t('placard'), t('rapporte.')],
      bloc: (
        <>
          <span className="ax-num">05 / 05</span>
          <p>{t('Publiez une annonce avec un prix par jour, une caution et des photos. Vous acceptez ou refusez chaque demande.')}</p>
          <Link className="ax-btn clair" to={publier}>{t('Publier une annonce')}</Link>
        </>
      ),
    },
  ]
  const N = CHAPITRES.length

  const section = useRef(null)
  const scene = useRef(null)
  const toile = useRef(null)
  const titres = useRef([])
  const blocs = useRef([])
  const defiler = useRef(null)
  const couleurs = useRef(CHAPITRES.map((c) => [c.fond, c.encre, c.fondSombre || c.fond, c.encreSombre || c.encre]))

  useEffect(() => {
    const sec = section.current
    const stage = scene.current
    const canvas = toile.current
    const COUL = couleurs.current
    const reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let actif = false, raf = 0, fini = false, rendu = null, lisse = 0
    const souris = { x: 0, y: 0, cx: 0, cy: 0 }

    const progression = () => {
      const r = sec.getBoundingClientRect()
      const total = r.height - window.innerHeight
      return total > 0 ? borne(-r.top / total) : 0
    }

    const peindre = (p) => {
      const pos = p * N
      const i = Math.min(N - 1, Math.floor(pos))
      const t = i < N - 1 ? adoucir(borne((pos - i - 0.72) / 0.28)) : 0
      const j = Math.min(N - 1, i + 1)
      const d = document.documentElement.dataset.theme === 'dark' ? 2 : 0
      stage.style.setProperty('--fond', melange(COUL[i][d], COUL[j][d], t))
      stage.style.setProperty('--encre', melange(COUL[i][d + 1], COUL[j][d + 1], t))
      for (let k = 0; k < N; k++) {
        const d = pos - k
        const entree = k === 0 ? 1 : adoucir(borne((d + 0.06) / 0.3))
        const sortie = k === N - 1 ? 0 : adoucir(borne((d - 0.72) / 0.28))
        const vis = entree * (1 - sortie)
        const h = titres.current[k], b = blocs.current[k]
        if (h) {
          h.style.opacity = vis
          h.style.visibility = vis < 0.01 ? 'hidden' : 'visible'
          h.style.transform = `translate3d(0, ${(1 - entree) * 18 - sortie * 14}vh, 0)`
          // le double n'apparaît que pendant le mouvement : au repos, le titre est net
          const ecart = (1 - entree) * 26 + sortie * 20
          h.style.setProperty('--ecart', `${ecart}px`)
          h.style.setProperty('--double', Math.min(1, ecart / 8) * 0.5)
        }
        if (b) {
          const v = k === 0 ? 1 - sortie : adoucir(borne((d - 0.1) / 0.25)) * (1 - sortie)
          b.style.opacity = v
          b.style.visibility = v < 0.01 ? 'hidden' : 'visible'
          b.style.transform = `translate3d(0, ${(1 - (k === 0 ? 1 : adoucir(borne((d - 0.1) / 0.25)))) * 24}px, 0)`
        }
      }
      if (defiler.current) defiler.current.style.opacity = borne(1 - pos * 4)
      return { pos, i, t, j }
    }

    const boucle = () => {
      raf = 0
      if (!actif || fini) return
      lisse += (progression() - lisse) * (reduit ? 1 : 0.12)
      souris.cx += (souris.x - souris.cx) * 0.06
      souris.cy += (souris.y - souris.cy) * 0.06
      const etat = peindre(lisse)
      if (rendu) rendu(lisse, etat, souris)
      raf = requestAnimationFrame(boucle)
    }
    const relancer = () => { if (!raf && actif) raf = requestAnimationFrame(boucle) }
    const io = new IntersectionObserver(([e]) => { actif = e.isIntersecting; relancer() }, { rootMargin: '100px 0px' })
    io.observe(sec)
    const bouge = (e) => {
      souris.x = (e.clientX / window.innerWidth) * 2 - 1
      souris.y = (e.clientY / window.innerHeight) * 2 - 1
    }
    window.addEventListener('pointermove', bouge, { passive: true })
    peindre(0)

    let nettoyer3d = () => {}
    ;(async () => {
      try {
        const THREE = await import('three')
        const { RoomEnvironment } = await import('three/examples/jsm/environments/RoomEnvironment.js')
        if (fini) return

        const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
        renderer.outputColorSpace = THREE.SRGBColorSpace
        renderer.toneMapping = THREE.NeutralToneMapping

        const sc = new THREE.Scene()
        const pmrem = new THREE.PMREMGenerator(renderer)
        const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
        sc.environment = env
        sc.environmentIntensity = 0.6

        const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100)
        camera.position.set(0, 0, 10)
        const cle = new THREE.DirectionalLight(0xffffff, 2.0)
        cle.position.set(3, 4, 6)
        sc.add(cle)
        const contre = new THREE.DirectionalLight(0xffd29a, 2.2)
        contre.position.set(-5, 1, -4)
        sc.add(contre)

        // --- le logo : tuile arrondie biseautée ---
        const L = 2.4, R = 0.62, EP = 0.42
        const forme = new THREE.Shape()
        const a = L / 2
        forme.moveTo(-a + R, -a)
        forme.lineTo(a - R, -a); forme.quadraticCurveTo(a, -a, a, -a + R)
        forme.lineTo(a, a - R); forme.quadraticCurveTo(a, a, a - R, a)
        forme.lineTo(-a + R, a); forme.quadraticCurveTo(-a, a, -a, a - R)
        forme.lineTo(-a, -a + R); forme.quadraticCurveTo(-a, -a, -a + R, -a)
        const geoTuile = new THREE.ExtrudeGeometry(forme, {
          depth: EP, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.12, bevelSegments: 10, curveSegments: 32,
        })
        geoTuile.translate(0, 0, -EP / 2)
        const matTuile = new THREE.MeshPhysicalMaterial({ color: 0xc4552b, roughness: 0.4, clearcoat: 0.7, clearcoatRoughness: 0.22, sheen: 0.3, sheenColor: new THREE.Color(0xffb38a) })
        const tuile = new THREE.Mesh(geoTuile, matTuile)

        // --- la clé blanche (mêmes tracés que le logo SVG 24×24 du site) ---
        const matCle = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.05, emissive: 0xffffff, emissiveIntensity: 0.06 })
        const S = 1.62 / 24, RAY = 1.25 * S
        const P = (x, y) => new THREE.Vector3((x - 12) * S, (12 - y) * S, 0)
        const faceCle = () => {
          const g = new THREE.Group()
          const anneau = new THREE.Mesh(new THREE.TorusGeometry(4 * S, RAY, 24, 64), matCle)
          anneau.position.copy(P(8, 15))
          g.add(anneau)
          ;[[10.8, 12.2, 20, 3], [17, 6, 20, 9], [14.5, 8.5, 16.5, 10.5]].forEach(([x1, y1, x2, y2]) => {
            const A = P(x1, y1), B = P(x2, y2)
            const lg = A.distanceTo(B)
            const m = new THREE.Mesh(new THREE.CapsuleGeometry(RAY, lg, 8, 24), matCle)
            m.position.copy(A.clone().add(B).multiplyScalar(0.5))
            m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize())
            g.add(m)
          })
          return g
        }
        const devant = faceCle(); devant.position.z = EP / 2 + 0.14
        const derriere = faceCle(); derriere.rotation.y = Math.PI; derriere.position.z = -(EP / 2 + 0.14)

        const logo = new THREE.Group()
        logo.add(tuile, devant, derriere)
        const pivot = new THREE.Group()
        pivot.add(logo)
        sc.add(pivot)
        // les objets à louer qui prennent la place du logo, chapitre après chapitre
        const objets3d = construireObjets(THREE)
        NOMS_OBJETS.forEach((n) => sc.add(objets3d[n]))

        // --- les objets du catalogue, en cartes ---
        let objets = OBJETS_DEMO
        // sans serveur, la carte montre les villes de la démonstration
        let parVille = OBJETS_DEMO.reduce((l, o) => (l.some((v) => v.ville === o.ville) ? l : [...l, { ville: o.ville, n: 1 }]), [])
        try {
          const a = await api('/reservations/annonces/apercu/')
          if (!fini) setApercu(a)
          objets = versCartes(a)
          parVille = a.par_ville || []
        } catch { /* catalogue injoignable : on garde la démonstration */ }
        // police des textes dessinés en 3D : Tajawal pour l'arabe (Manrope n'a pas de lettres arabes)
        const POLICE = langue === 'ar' ? 'Tajawal, system-ui, sans-serif' : 'Manrope, system-ui, sans-serif'
        try { await document.fonts?.load(`800 40px ${POLICE.split(',')[0]}`) } catch { /* police système */ }
        await document.fonts?.ready
        const charger = (src) => new Promise((ok) => {
          if (!src) { ok(null); return }
          const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); im.src = src
        })
        const images = await Promise.all(objets.map((o) => charger(o.src)))
        if (fini) { renderer.dispose(); return }
        const cartes = objets.map((o, k) => {
          const c = document.createElement('canvas')
          c.width = 512; c.height = 680
          const x = c.getContext('2d')
          const arrondi = (px, py, w, h, r) => { x.beginPath(); x.roundRect(px, py, w, h, r) }
          arrondi(0, 0, 512, 680, 34); x.fillStyle = '#FFFDF8'; x.fill()
          x.save(); arrondi(18, 18, 476, 500, 22); x.clip()
          const im = images[k]
          if (im) {
            // recadrage « cover » : la photo remplit le cadre sans être déformée
            const r = Math.max(476 / im.width, 500 / im.height)
            const w = im.width * r, hh = im.height * r
            x.drawImage(im, 18 + (476 - w) / 2, 18 + (500 - hh) / 2, w, hh)
          } else {
            x.fillStyle = '#F1EADD'; x.fillRect(18, 18, 476, 500)
            x.fillStyle = '#C4552B'; x.beginPath(); x.arc(256, 268, 92, 0, Math.PI * 2); x.fill()
            x.fillStyle = '#FFE7A8'; x.font = `800 96px ${POLICE}`; x.textAlign = 'center'
            x.fillText((o.nom[0] || '?').toUpperCase(), 256, 302); x.textAlign = 'left'
          }
          x.restore()
          x.fillStyle = '#1D2433'; x.font = `800 40px ${POLICE}`
          let nom = o.nom
          while (nom.length > 1 && x.measureText(nom).width > 452) nom = nom.slice(0, -1)
          x.fillText(nom === o.nom ? nom : `${nom.trimEnd()}…`, 30, 578)
          x.fillStyle = '#A8441F'; x.font = `700 30px ${POLICE}`
          x.fillText(traduire('{p} DT / jour', { p: o.prix }, langue), 30, 628)
          x.fillStyle = '#646A79'; x.font = `600 26px ${POLICE}`
          const ville = o.ville || ''
          x.fillText(ville, 482 - x.measureText(ville).width, 628)
          const tex = new THREE.CanvasTexture(c)
          tex.colorSpace = THREE.SRGBColorSpace
          tex.anisotropy = renderer.capabilities.getMaxAnisotropy()
          const m = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.395), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, side: THREE.DoubleSide }))
          m.visible = false
          sc.add(m)
          return m
        })

        // --- la carte de Tunisie : support (rotation verticale) > inclinaison > pays + épingles ---
        const carte = construireCarte(THREE, parVille, POLICE)
        const centreCarte = new THREE.Box3().setFromObject(carte.groupe).getCenter(new THREE.Vector3())
        carte.groupe.position.set(-centreCarte.x, -centreCarte.y, 0)
        const inclinaison = new THREE.Group()
        inclinaison.rotation.x = -0.82
        inclinaison.add(carte.groupe)
        const support = new THREE.Group()
        support.add(inclinaison)
        support.visible = false
        sc.add(support)
        let survolCarte = -1
        let logoSurvole = false, frisson = 0

        // survol et clic sur les cartes (la toile laisse passer la souris : on écoute le plan)
        const rayon3d = new THREE.Raycaster()
        const pointeur = new THREE.Vector2(9, 9)
        const survols = cartes.map(() => 0)
        let survol = -1
        const surPointeur = (e) => {
          const r = stage.getBoundingClientRect()
          pointeur.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
        }
        const surSortie = () => pointeur.set(9, 9)
        const surClic = (e) => {
          if (e.target.closest('a, button, input, form, label')) return
          surPointeur(e)
          rayon3d.setFromCamera(pointeur, camera)
          const touche = rayon3d.intersectObjects(cartes.filter((m) => m.visible))[0]
          if (touche) { ouvrir.current(objets[cartes.indexOf(touche.object)]); return }
          if (support.visible) {
            const ep = rayon3d.intersectObjects(carte.ciblesActives())[0]
            if (ep) ouvrir.current({ filtreVille: carte.epingles[ep.object.userData.index].userData.ville })
          }
        }
        stage.addEventListener('pointermove', surPointeur, { passive: true })
        stage.addEventListener('pointerleave', surSortie)
        stage.addEventListener('click', surClic)

        const etroit = () => stage.clientWidth < 720
        // en arabe (droite à gauche) la scène est en miroir : titres à droite, logo et carte à gauche
        const sens = langue === 'ar' ? -1 : 1
        const taillePlan = () => {
          const w = stage.clientWidth, h = stage.clientHeight
          renderer.setSize(w, h, false)
          camera.aspect = w / h
          camera.position.z = etroit() ? 17 : 10
          camera.updateProjectionMatrix()
        }
        taillePlan()
        const ro = new ResizeObserver(taillePlan)
        ro.observe(stage)

        rendu = (p, { pos, i, t, j }, s) => {
          const now = performance.now()
          const A = POSES[i], B = POSES[j]
          const mix = (k) => lerp(A[k], B[k], t)
          const mobile = etroit()
          pivot.position.x = mix('x') * (mobile ? 0 : 1.75) * sens
          pivot.position.y = mobile ? 1.5 : mix('y') + Math.sin(now / 1600) * 0.05
          pivot.scale.setScalar(mix('s'))

          // survol du logo : petit carillon + frisson (une fois par entrée de la souris)
          let surLogo = false
          if (pivot.scale.x > 0.3) {
            rayon3d.setFromCamera(pointeur, camera)
            surLogo = rayon3d.intersectObject(logo, true).length > 0
          }
          if (surLogo && !logoSurvole) { jouerCarillon(); if (!reduit) frisson = 1 }
          logoSurvole = surLogo
          frisson *= 0.93

          // le logo tourne avec le défilement, et s'incline un peu vers la souris
          const tour = reduit ? (Math.round(pos) % 2) * Math.PI : p * Math.PI * 4
          logo.rotation.y = tour + s.cx * 0.3
          logo.rotation.x = Math.sin(p * Math.PI * 3) * 0.35 + s.cy * 0.18
          logo.rotation.z = Math.sin(p * Math.PI * 2) * 0.1 + Math.sin(now / 38) * 0.09 * frisson
          logo.scale.setScalar(1 + 0.06 * frisson)

          // tente, appareil photo, perceuse : grandissent quand le logo s'efface, tournent avec le défilement
          NOMS_OBJETS.forEach((n, k) => {
            const g = objets3d[n]
            const w = lerp(A.o === n ? 1 : 0, B.o === n ? 1 : 0, t)
            g.visible = w > 0.01
            if (!g.visible) return
            g.position.set(pivot.position.x, pivot.position.y + (reduit ? 0 : Math.sin(now / 1500 + k) * 0.06), 0)
            g.scale.setScalar(adoucir(w) * (mobile ? 0.8 : 1.05))
            g.rotation.set(0.28 + s.cy * 0.15, tour * 0.75 - 0.55 + s.cx * 0.35 + (1 - w) * 1.6, Math.sin(p * Math.PI * 2 + k) * 0.06)
          })

          // cartes : sortent du logo, tournent autour (devant ET derrière), puis y rentrent
          const vis = mix('c')
          survol = -1
          if (vis > 0.5) {
            rayon3d.setFromCamera(pointeur, camera)
            const touche = rayon3d.intersectObjects(cartes)[0]
            if (touche) survol = cartes.indexOf(touche.object)
          }
          // carte de Tunisie
          const vm = mix('m')
          support.visible = vm > 0.01
          survolCarte = -1
          if (support.visible) {
            if (vm > 0.6) {
              rayon3d.setFromCamera(pointeur, camera)
              const ep = rayon3d.intersectObjects(carte.ciblesActives())[0]
              if (ep) survolCarte = ep.object.userData.index
            }
            support.position.set(mobile ? 0 : 1.6 * sens, mobile ? 1.55 : -0.32, 0)
            support.scale.setScalar(adoucir(vm) * (mobile ? 0.82 : 0.84))
            // la carte pivote doucement pendant le chapitre et suit un peu la souris
            support.rotation.y = (pos - 2.5) * 0.35 + s.cx * 0.15 + (reduit ? 0 : Math.sin(now / 2600) * 0.04)
            inclinaison.rotation.x = -0.82 + s.cy * 0.08
            carte.animer(vm, now, survolCarte, { camera, largeur: stage.clientWidth, hauteur: stage.clientHeight, grand: mobile })
          }
          stage.style.cursor = survol >= 0 || survolCarte >= 0 ? 'pointer' : ''
          const rayon = (mobile ? 1.9 : cartes.length > 6 ? 3.4 : 3.1) * adoucir(vis)
          cartes.forEach((m, k) => {
            m.visible = vis > 0.01
            if (!m.visible) return
            const ang = (k / cartes.length) * Math.PI * 2 + p * Math.PI * 3 + now / 9000
            m.position.set(
              pivot.position.x + Math.cos(ang) * rayon,
              pivot.position.y + Math.sin(ang * 2 + k) * 0.28 * vis + (mobile ? 0 : Math.sin(ang) * 0.5),
              Math.sin(ang) * rayon * 0.75,
            )
            survols[k] += ((survol === k ? 1 : 0) - survols[k]) * 0.18
            const h = survols[k]
            m.position.z += h * 0.6
            m.scale.setScalar(adoucir(vis) * (mobile ? 0.75 : 1) * (1 + h * 0.18))
            // au survol, la carte se tourne face à vous
            m.rotation.set(0, -Math.cos(ang) * 0.35 * (1 - h), Math.sin(ang + k) * 0.06 * (1 - h))
            m.renderOrder = h > 0.05 ? 1 : 0
          })
          renderer.render(sc, camera)
        }
        stage.classList.add('pret')
        relancer()

        nettoyer3d = () => {
          ro.disconnect()
          stage.removeEventListener('pointermove', surPointeur)
          stage.removeEventListener('pointerleave', surSortie)
          stage.removeEventListener('click', surClic)
          env.dispose(); pmrem.dispose()
          sc.traverse((o) => {
            if (o.isMesh) {
              o.geometry.dispose()
              ;[].concat(o.material).forEach((m) => { m.map?.dispose(); m.dispose() })
            }
            if (o.isSprite) { o.material.map?.dispose(); o.material.dispose() }
          })
          renderer.dispose()
        }
      } catch (err) {
        console.warn('[RENTILI] Scène 3D indisponible', err)
        stage.classList.add('sans-3d')
      }
    })()

    return () => {
      fini = true
      cancelAnimationFrame(raf)
      io.disconnect()
      window.removeEventListener('pointermove', bouge)
      nettoyer3d()
    }
  }, [N, langue])

  return (
    <section className="ax" ref={section} style={{ '--n': N }}>
      <div className="ax-scene" ref={scene}>
        <div className="ax-grain" aria-hidden="true" />
        {CHAPITRES.map((c, k) => (
          <Titre key={k} lignes={c.titre} cote={c.cote} niveau={c.niveau} cache={c.cache} refEl={(el) => { titres.current[k] = el }} />
        ))}
        <canvas className="ax-toile" ref={toile} aria-hidden="true" />
        {CHAPITRES.map((c, k) => (
          <div key={k} className={`ax-bloc ${c.cote}`} ref={(el) => { blocs.current[k] = el }}>
            {c.bloc}
          </div>
        ))}
        <span className="ax-defiler" ref={defiler} aria-hidden="true">{t('Défilez')}<i /></span>
        <button type="button" className="ax-son" onClick={basculerSon} aria-pressed={son}
          aria-label={son ? t('Couper le son') : t('Activer le son')} title={son ? t('Son activé') : t('Son coupé')}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M11 5 6 9H3v6h3l5 4V5z" />
            {son ? <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" /> : <path d="m16 9 5 6M21 9l-5 6" />}
          </svg>
        </button>
      </div>
    </section>
  )
}
