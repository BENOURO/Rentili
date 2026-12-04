import { useEffect, useRef, useState } from 'react'

const Reconnaissance = typeof window !== 'undefined' ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null
export const dicteePossible = !!Reconnaissance

/**
 * Dictée vocale (API Web Speech du navigateur, gratuite ; Chrome et Edge).
 * `surTexte(texte, fini)` reçoit le texte au fur et à mesure, puis la version finale.
 */
export default function useDictee(locale, surTexte) {
  const [ecoute, setEcoute] = useState(false)
  const reco = useRef(null)
  const rappel = useRef(surTexte)
  useEffect(() => { rappel.current = surTexte }, [surTexte])
  useEffect(() => () => reco.current?.abort(), [])

  const demarrer = () => {
    if (!Reconnaissance || ecoute) return
    const r = new Reconnaissance()
    r.lang = locale
    r.interimResults = true
    r.maxAlternatives = 1
    r.onresult = (e) => {
      const res = e.results[e.results.length - 1]
      rappel.current(Array.from(e.results).map((x) => x[0].transcript).join(' ').trim(), res.isFinal)
    }
    r.onend = () => setEcoute(false)
    r.onerror = () => setEcoute(false)
    reco.current = r
    setEcoute(true)
    r.start()
  }
  const arreter = () => reco.current?.stop()
  return { ecoute, demarrer, arreter }
}
