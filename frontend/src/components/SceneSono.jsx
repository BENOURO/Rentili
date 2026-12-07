import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import './SceneSono.css'

/*
  Scène pilotée par le défilement : une sono en 3D tourne pendant qu'on descend,
  les grands titres passent derrière elle et chaque chapitre a sa couleur.
  Modèle : « BoomBox », Khronos glTF Sample Assets, domaine public (CC0),
  compressé (textures webp 1024, meshopt) dans public/modeles/sono.glb.
*/

const CHAPITRES = [
  {
    fond: '#C4552B', encre: '#FFE7A8',
    titre: ['Louez la fête,', 'pas la sono.'],
    texte: "Une sono 300 W pour un anniversaire à Sousse : 60 DT la journée chez un particulier, au lieu de l'acheter pour un seul soir.",
    cote: 'gauche',
  },
  {
    fond: '#1D2433', encre: '#F1EADD',
    titre: ['Elle dort', 'dans un placard.'],
    texte: "Chez son propriétaire, elle sort deux fois par an. Le reste du temps, elle attend. Sur RENTILI, elle lui rapporte quelque chose.",
    cote: 'droite',
  },
  {
    fond: '#4C7A39', encre: '#F8F4EC',
    titre: ['À deux rues', 'de chez vous.'],
    texte: 'Filtrez par ville et par dates : le calendrier ne vous montre que les jours où elle est libre.',
    cote: 'gauche',
  },
  {
    fond: '#F1EADD', encre: '#A8441F',
    titre: ['Caution rendue,', 'son au maximum.'],
    texte: 'Les 300 DT de caution sont affichés avant la demande et rendus au retour. Aucun paiement tant que le propriétaire n\'a pas accepté.',
    cote: 'droite',
    action: true,
  },
]

const N = CHAPITRES.length

// mélange de deux couleurs hexadécimales
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const melange = (a, b, t) => {
  const x = hex(a), y = hex(b)
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(',')})`
}
const adoucir = (t) => t * t * (3 - 2 * t)
const borne = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))

export default function SceneSono() {
  const section = useRef(null)
  const scene = useRef(null)
  const toile = useRef(null)
  const titres = useRef([])
  const textes = useRef([])

  useEffect(() => {
    const sec = section.current
    const stage = scene.current
    const canvas = toile.current
    const reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let actif = false
    let raf = 0
    let fini = false
    let rendu = null // fonction de rendu 3D une fois le modèle chargé
    const souris = { x: 0, y: 0, cx: 0, cy: 0 }
    let lisse = 0 // progression lissée

    const progression = () => {
      const r = sec.getBoundingClientRect()
      const total = r.height - window.innerHeight
      return total > 0 ? borne(-r.top / total) : 0
    }

    const peindre = (p) => {
      // p de 0 à 1 sur toute la section ; chaque chapitre occupe 1/N
      const pos = p * N
      const i = Math.min(N - 1, Math.floor(pos))
      const local = pos - i
      // couleur : transition sur les 25 % de fin de chapitre
      const t = i < N - 1 ? adoucir(borne((local - 0.75) / 0.25)) : 0
      const suiv = CHAPITRES[Math.min(N - 1, i + 1)]
      stage.style.setProperty('--fond', melange(CHAPITRES[i].fond, suiv.fond, t))
      stage.style.setProperty('--encre', melange(CHAPITRES[i].encre, suiv.encre, t))

      CHAPITRES.forEach((_, k) => {
        // visibilité d'un chapitre : entre en glissant, reste, ressort vers le haut
        const d = pos - k // 0..1 pendant le chapitre k
        const entree = k === 0 ? 1 : adoucir(borne((d + 0.05) / 0.3))
        const sortie = k === N - 1 ? 0 : adoucir(borne((d - 0.72) / 0.28))
        const vis = entree * (1 - sortie)
        const h = titres.current[k]
        const tx = textes.current[k]
        if (h) {
          h.style.opacity = vis
          h.style.transform = `translate3d(0, ${(1 - entree) * 18 - sortie * 14}vh, 0)`
          h.style.visibility = vis < 0.01 ? 'hidden' : 'visible'
          // le « double » décalé suit avec du retard, comme une impression en deux passes
          h.style.setProperty('--ecart', `${(1 - entree) * 26 + sortie * 20 + 6}px`)
        }
        if (tx) {
          const v2 = adoucir(borne((d - 0.12) / 0.25)) * (1 - sortie)
          tx.style.opacity = k === 0 ? Math.max(v2, 1 - sortie) : v2
          tx.style.transform = `translate3d(0, ${(1 - (k === 0 ? 1 : v2)) * 24}px, 0)`
          tx.style.visibility = tx.style.opacity < 0.01 ? 'hidden' : 'visible'
        }
      })
      return { pos, i, local }
    }

    const boucle = () => {
      raf = 0
      if (!actif || fini) return
      const p = progression()
      lisse += (p - lisse) * (reduit ? 1 : 0.12)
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

    // --- 3D, chargée à la demande pour ne pas alourdir la page ---
    let nettoyer3d = () => {}
    ;(async () => {
      try {
        const THREE = await import('three')
        const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js')
        const { MeshoptDecoder } = await import('three/examples/jsm/libs/meshopt_decoder.module.js')
        const { RoomEnvironment } = await import('three/examples/jsm/environments/RoomEnvironment.js')
        if (fini) return

        const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
        renderer.outputColorSpace = THREE.SRGBColorSpace
        renderer.toneMapping = THREE.ACESFilmicToneMapping
        renderer.toneMappingExposure = 1.05

        const sc = new THREE.Scene()
        const pmrem = new THREE.PMREMGenerator(renderer)
        const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
        sc.environment = env
        sc.environmentIntensity = 0.55

        const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100)
        camera.position.set(0, 0, 9)

        const cle = new THREE.DirectionalLight(0xffffff, 2.2)
        cle.position.set(3, 4, 5)
        sc.add(cle)
        const contre = new THREE.DirectionalLight(0xffd29a, 1.6) // liseré chaud
        contre.position.set(-4, 2, -3)
        sc.add(contre)

        const pivot = new THREE.Group()
        sc.add(pivot)

        const loader = new GLTFLoader()
        loader.setMeshoptDecoder(MeshoptDecoder)
        const gltf = await loader.loadAsync('/modeles/sono.glb')
        if (fini) { renderer.dispose(); return }
        const modele = gltf.scene
        const boite = new THREE.Box3().setFromObject(modele)
        const taille = boite.getSize(new THREE.Vector3()).length()
        const centre = boite.getCenter(new THREE.Vector3())
        modele.position.sub(centre)
        const groupe = new THREE.Group()
        groupe.add(modele)
        groupe.scale.setScalar(3.4 / taille)
        pivot.add(groupe)

        // l'écran « PLAY » pulse doucement
        let ecran = null
        modele.traverse((o) => { if (o.isMesh && o.material?.emissiveMap) ecran = o.material })

        const taillePlan = () => {
          const w = stage.clientWidth, h = stage.clientHeight
          renderer.setSize(w, h, false)
          camera.aspect = w / h
          // sur écran étroit on recule pour garder l'objet entier
          camera.position.z = w < 720 ? 12.5 : 9
          camera.updateProjectionMatrix()
        }
        taillePlan()
        const ro = new ResizeObserver(taillePlan)
        ro.observe(stage)

        const etroit = () => stage.clientWidth < 720
        rendu = (p, { pos }, s) => {
          const now = performance.now()
          // position latérale : l'objet se place du côté opposé au texte du chapitre
          const cotes = CHAPITRES.map((c) => (c.cote === 'gauche' ? 1 : -1))
          const i = Math.min(N - 1, Math.floor(pos))
          const t = adoucir(borne((pos - i - 0.7) / 0.3))
          const cible = cotes[i] + (cotes[Math.min(N - 1, i + 1)] - cotes[i]) * (i < N - 1 ? t : 0)
          const ampli = etroit() ? 0 : 1.55
          pivot.position.x = cible * ampli
          pivot.position.y = etroit() ? 1.2 : Math.sin(p * Math.PI * 2) * 0.18

          // rotation pilotée par le défilement + légère inclinaison vers la souris
          const tour = reduit ? (Math.round(pos) / N) * Math.PI * 2 : p * Math.PI * 2 * 1.5
          pivot.rotation.y = tour - 0.35 + s.cx * 0.25
          pivot.rotation.x = Math.sin(p * Math.PI * 3) * 0.45 + 0.12 + s.cy * 0.15
          pivot.rotation.z = Math.sin(p * Math.PI * 2 + 1) * 0.12
          if (!reduit) pivot.rotation.y += Math.sin(now / 1400) * 0.03 // respiration
          if (ecran) ecran.emissiveIntensity = 0.8 + Math.sin(now / 500) * 0.25
          renderer.render(sc, camera)
        }
        stage.classList.add('pret')
        relancer()

        nettoyer3d = () => {
          ro.disconnect()
          env.dispose(); pmrem.dispose()
          sc.traverse((o) => {
            if (o.isMesh) {
              o.geometry.dispose()
              Object.values(o.material).forEach((v) => v?.isTexture && v.dispose())
              o.material.dispose()
            }
          })
          renderer.dispose()
        }
      } catch (err) {
        // pas de WebGL ou modèle introuvable : les titres et les couleurs restent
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
  }, [])

  return (
    <section className="sono" ref={section} aria-label="Exemple : louer une sono sur RENTILI" style={{ '--n': N }}>
      <div className="sono-scene" ref={scene}>
        <div className="sono-grain" aria-hidden="true" />
        {CHAPITRES.map((c, k) => (
          <h2
            key={k}
            className={`sono-titre ${c.cote}`}
            ref={(el) => { titres.current[k] = el }}
          >
            <span className="calque plein">{c.titre.map((l) => <span key={l}>{l}</span>)}</span>
            <span className="calque contour" aria-hidden="true">{c.titre.map((l) => <span key={l}>{l}</span>)}</span>
          </h2>
        ))}
        <canvas className="sono-toile" ref={toile} aria-hidden="true" />
        {CHAPITRES.map((c, k) => (
          <div key={k} className={`sono-texte ${c.cote}`} ref={(el) => { textes.current[k] = el }}>
            <span className="sono-num">0{k + 1} / 0{N}</span>
            <p>{c.texte}</p>
            {c.action && (
              <Link className="sono-btn" to="/annonces">Voir les objets à louer</Link>
            )}
          </div>
        ))}
      </div>
    </section>
  )
}
