/* eslint-disable react-refresh/only-export-components */

/** Extrait de `text` centré sur la première occurrence de `term`. */
export function snippet(text, term, radius = 32) {
  const i = text.toLowerCase().indexOf(term.toLowerCase())
  if (i < 0) return text
  const start = Math.max(0, i - radius)
  const end = Math.min(text.length, i + term.length + radius)
  return `${start > 0 ? '…' : ''}${text.slice(start, end)}${end < text.length ? '…' : ''}`
}

/** Affiche `text` en surlignant `term`. */
export function Highlight({ text, term }) {
  if (!term) return text
  const re = new RegExp(`(${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi')
  return text.split(re).map((part, i) => (i % 2 ? <mark key={i}>{part}</mark> : part))
}