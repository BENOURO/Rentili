import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLangue, useT } from '../../i18n'
import { useTheme } from '../theme'
import { basculerSon, jouerGrincement, jouerHeurtoir, useSon } from '../son'
import Porte from '../porte/Porte'
import { ACCUEIL } from '../porte/clous'
import { objetDetoure } from '../porte/couleurs'
import { RechercheVive } from '../AccueilOutils'
import './Entree.css'

/*
  L'entrée du site : un mur au soleil, une porte. On frappe (sur un heurtoir, ou avec le bouton) et la porte s'ouvre
  sur un vrai objet du catalogue, avec son prix ; on frappe encore, un autre objet. En défilant, on passe la porte.
  La scène 3D est dans rue3d.js. Sans WebGL, la même porte est dessinée en SVG. Animations réduites : image fixe.
*/
const ETROIT = '(max-width: 899px), (max-aspect-ratio: 13/10)' // même règle que dans Entree.css
const nombre = (v) => Number(v).toLocaleString('fr-FR', { maximumFractionDigits: 2 })

function phraseCatalogue(a, t) {
  if (!a?.total) return null
  const objets = a.total > 1 ? t('{n} objets à louer', { n: a.total }) : t('1 objet à louer')
  const villes = !a.villes ? '' : a.villes > 1 ? t(' dans {n} villes', { n: a.villes }) : t(' dans 1 ville')
  const prix = Number(a.prix_min) === Number(a.prix_max) ? t(', à {p} DT la journée.', { p: nombre(a.prix_min) })
    : t(', de {min} à {max} DT la journée.', { min: nombre(a.prix_min), max: nombre(a.prix_max) })
  return `${objets}${villes}${prix}`
}

export default function Entree({ apercu }) {
  const t = useT()
  const langue = useLangue()
  const nuit = useTheme() === 'dark'
  const son = useSon()
  const section = useRef(null), scene = useRef(null), toile = useRef(null), mot = useRef(null), etiquette = useRef(null), bouton = useRef(null)
  const [mode, setMode] = useState('attente') // attente (la 3D se prépare) | pret | sans3d
  const [ouvert, setOuvert] = useState(false)
  const [rang, setRang] = useState(-1) // l'objet montré derrière la porte
  const objets = apercu?.vedettes || []
  const objet = rang >= 0 && objets.length ? objets[rang % objets.length] : null
  // ce que la boucle d'animation lit sans attendre React
  const jeu = useRef({ rue: null, cible: 0, ouvre: 0, occupe: false, touche: false, dessiner: null, objets, rang: -1, nuit })
  useEffect(() => { jeu.current.objets = objets })

  /** Toc toc : on frappe, la porte s'ouvre sur l'objet suivant. `voix` : le heurtoir (0, 1, 2). */
  const frapper = useCallback((voix = 1, sansSon = false) => {
    const j = jeu.current
    if (j.occupe || !j.objets.length) return
    j.occupe = true
    const reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const ouvrir = () => {
      j.rang += 1
      const o = j.objets[j.rang % j.objets.length]
      setRang(j.rang)
      Promise.resolve(j.rue?.montrer({ detoure: objetDetoure(o.photo), photo: o.photo })).then(() => {
        j.cible = 1
        if (reduit) { j.ouvre = 1; j.dessiner?.() }
        setOuvert(true)
        if (!sansSon) jouerGrincement()
        window.setTimeout(() => { j.occupe = false }, reduit ? 0 : 700)
      })
    }
    const toquer = () => {
      j.rue?.frapper(voix, performance.now())
      if (!sansSon) jouerHeurtoir(voix < 0 ? 1 : voix)
      window.setTimeout(ouvrir, reduit ? 0 : 520)
    }
    if (j.cible) { // on referme d'abord
      j.cible = 0
      setOuvert(false)
      if (reduit) j.ouvre = 0
      window.setTimeout(toquer, reduit ? 0 : 620)
    } else toquer()
  }, [])

  useEffect(() => {
    const j = jeu.current
    const sec = section.current, stage = scene.current
    // une toile neuve à chaque montage : deux scènes ne doivent jamais partager le même contexte WebGL
    const canvas = document.createElement('canvas')
    toile.current.replaceChildren(canvas)
    const reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let fini = false, raf = 0, visible = true, lisse = 0, avant = 0, images = 0, cumul = 0, niveau = 0
    const souris = { x: 0, y: 0, cx: 0, cy: 0 }

    const avancee = () => {
      const r = sec.getBoundingClientRect(), total = r.height - stage.clientHeight
      return total > 10 ? Math.min(1, Math.max(0, -r.top / total)) : 0
    }
    let etroit = false
    /** Mesure le texte, puis cadre la scène à côté. */
    const placer = () => {
      const m = mot.current, l = stage.clientWidth || 1
      if (!m || !j.rue) return
      etroit = window.matchMedia(ETROIT).matches
      const debut = document.documentElement.dir === 'rtl' ? l - m.offsetLeft - m.offsetWidth : m.offsetLeft
      const [titre, ...reste] = m.children
      const lignes = document.createRange(); lignes.selectNodeContents(titre) // la ligne la plus longue, pas la boîte
      const echelle = m.getBoundingClientRect().width / m.offsetWidth || 1
      const fin = (largeur) => (debut + largeur + 22) / l
      const unite = j.rue.cadrer({
        etroit, titre: fin(lignes.getBoundingClientRect().width / echelle), colonne: fin(Math.max(...reste.map((e) => e.offsetWidth))),
        bas: (m.offsetTop + m.offsetHeight) / (stage.clientHeight || 1),
      })
      sec.toggleAttribute('data-petite', unite < 76) // petite porte : l'étiquette ne garde que le prix, pour ne pas cacher l'objet
    }
    const poserTextes = (p) => {
      const m = mot.current
      if (m) {
        m.style.opacity = Math.max(0, 1 - p * 3.4)
        m.style.transform = etroit ? `translateY(${-p * 40}vh)` : `translateX(${(document.documentElement.dir === 'rtl' ? 1 : -1) * p * 70}vw) scale(${1 + p * 0.5})`
        m.style.visibility = p > 0.3 ? 'hidden' : 'visible'
      }
      if (!j.rue) return
      const poser = (el, x, y, z, montre, plusBas = Infinity) => {
        if (!el) return
        const [px, py] = j.rue.projeter(x, y, z)
        el.style.transform = `translate(${px}px, ${Math.min(py, plusBas)}px)`
        el.style.opacity = montre
        el.style.visibility = montre < 0.02 ? 'hidden' : 'visible'
      }
      poser(etiquette.current, 0, 3.24, -0.1, Math.min(1, Math.max(0, j.ouvre * 2.2 - 1)) * Math.max(0, 1 - p * 5))
      poser(bouton.current, 0, 0.13, 0.66, Math.max(0, 1 - p * 6), stage.clientHeight - 54) // jamais coupé par le bas de l'écran
    }
    const dessiner = (t) => {
      j.rue.rendre({ p: lisse, ouvre: j.ouvre, mx: souris.cx, my: souris.cy, t })
      poserTextes(lisse)
    }
    j.dessiner = () => j.rue && dessiner(null)
    const boucle = (t) => {
      raf = 0
      if (fini || !visible || !j.rue) return
      const dt = avant ? Math.min(60, t - avant) : 16; avant = t
      // ordinateur lent : on allège la scène plutôt que de saccader
      images += 1
      if (images > 25) { cumul += dt; if (images === 75) { if (cumul / 50 > 30 && niveau < 2) { niveau += 1; j.rue.alleger(niveau) } images = 0; cumul = 0 } }
      const k = 1 - 0.9 ** (dt / 16)
      lisse += (avancee() - lisse) * Math.min(1, k * 1.5)
      j.ouvre += (j.cible - j.ouvre) * k * (j.cible ? 0.75 : 1.25)
      souris.cx += (souris.x - souris.cx) * k * 0.5; souris.cy += (souris.y - souris.cy) * k * 0.5
      dessiner(t)
      raf = requestAnimationFrame(boucle)
    }
    const relancer = () => { if (!raf && !fini && j.rue && !reduit) { avant = 0; raf = requestAnimationFrame(boucle) } }

    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; relancer() }, { rootMargin: '80px 0px' })
    io.observe(sec)
    const bouge = (e) => {
      souris.x = (e.clientX / innerWidth) * 2 - 1; souris.y = (e.clientY / innerHeight) * 2 - 1
      if (j.rue && e.target === canvas) canvas.style.cursor = j.rue.viser(e.clientX, e.clientY) === null ? '' : 'pointer'
    }
    const clic = (e) => {
      if (!j.rue || lisse > 0.15) return
      const voix = j.rue.viser(e.clientX, e.clientY)
      if (voix !== null) { j.touche = true; frapper(voix) }
    }
    window.addEventListener('pointermove', bouge, { passive: true })
    canvas.addEventListener('click', clic)
    const surDefile = () => { if (window.scrollY > 40) j.touche = true; if (j.rue && reduit) poserTextes(0) }
    window.addEventListener('scroll', surDefile, { passive: true })

    let ro
    let demo = 0
    import('./rue3d').then(({ construireRue }) => construireRue(canvas, { nuit: j.nuit })).then((rue) => {
      if (fini) { rue.detruire(); return }
      j.rue = rue
      placer()
      ro = new ResizeObserver(() => { placer(); if (reduit) dessiner(null) })
      ro.observe(canvas); ro.observe(mot.current) // la fenêtre, puis le texte (police chargée, autre langue)
      lisse = reduit ? 0 : avancee()
      dessiner(reduit ? null : performance.now())
      setMode('pret')
      relancer()
      // si on ne touche à rien, la porte montre d'elle-même comment ça marche, une fois
      demo = window.setTimeout(() => { if (!j.touche && j.rang < 0) frapper(1, true) }, 2600)
    }).catch((err) => { console.warn('[RENTILI] Scène 3D indisponible', err); if (!fini) setMode('sans3d') })

    return () => {
      fini = true
      window.clearTimeout(demo)
      cancelAnimationFrame(raf)
      io.disconnect(); ro?.disconnect()
      window.removeEventListener('pointermove', bouge); window.removeEventListener('scroll', surDefile)
      canvas.removeEventListener('click', clic)
      j.rue?.detruire(); j.rue = null
      canvas.remove()
    }
  }, [frapper, langue]) // l'arabe met la porte à gauche : la scène est recadrée

  useEffect(() => { jeu.current.nuit = nuit; jeu.current.rue?.nuit(nuit); jeu.current.dessiner?.() }, [nuit])

  const toc = () => { jeu.current.touche = true; frapper(1) }
  const phrase = phraseCatalogue(apercu, t)

  return (
    <section className={`entree mode-${mode}`} ref={section} aria-labelledby="entree-titre">
      <div className="entree-scene" ref={scene}>
        <div className="entree-toile" ref={toile} aria-hidden="true" />
        {mode === 'sans3d' && <Porte className="entree-secours" couleur="bleu" graine={ACCUEIL} heurtoirs ouverte={ouvert}>
          {objet && <img src={objetDetoure(objet.photo) || objet.photo} alt="" />}
        </Porte>}

        <div className="entree-mot" ref={mot}>
          <h1 id="entree-titre">{t('Frappez à la bonne porte.').replace('à la bonne', 'à\u00a0la\u00a0bonne')}</h1>
          <p>{t("La perceuse, la tente ou la sono qu'il vous faut dort chez un voisin. Louez-la à la journée : prix et caution sont affichés avant de demander.")}</p>
          <RechercheVive />
          {phrase && <Link className="entree-chiffres" to="/annonces">{phrase}</Link>}
        </div>

        {objet && (
          <Link className={`entree-etiquette${ouvert ? ' montre' : ''}`} ref={etiquette} to={`/annonces/${objet.id}`} tabIndex={ouvert ? 0 : -1} aria-hidden={!ouvert}>
            <span className="entree-carton">
              <b>{nombre(objet.prix_jour)} DT<small>{t('/ jour')}</small></b>
              <span>{objet.titre}</span>
              <small>{objet.ville}</small>
            </span>
          </Link>
        )}

        {objets.length > 0 && (
          <span className="entree-toc" ref={bouton}>
            <button type="button" onClick={toc}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5" r="2.4" /><path d="M9.6 6.2a7 7 0 1 0 4.8 0" /></svg>
              {rang < 0 ? t('Frapper à la porte') : t('Frapper encore')}
            </button>
          </span>
        )}
        <button type="button" className="outil entree-son" onClick={basculerSon} aria-pressed={son} aria-label={son ? t('Couper le son') : t('Activer le son')} title={son ? t('Son activé') : t('Son coupé')}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5z" />{son ? <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" /> : <path d="m16 9 5 6M21 9l-5 6" />}</svg>
        </button>
      </div>
    </section>
  )
}
