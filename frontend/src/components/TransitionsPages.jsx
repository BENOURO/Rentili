import { useEffect } from 'react'
import { flushSync } from 'react-dom'
import { useNavigate } from 'react-router-dom'

/*
  Transitions douces entre les pages, avec l'API View Transitions du navigateur (Chrome, Edge…) :
  fondu enchaîné, et la photo d'un objet « vole » de la liste jusqu'à sa page (même view-transition-name).
  Les autres navigateurs changent simplement de page, comme avant.
*/
export default function TransitionsPages() {
  const navigate = useNavigate()
  useEffect(() => {
    if (!document.startViewTransition) return undefined
    const surClic = (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
      const a = e.target.closest('a[href]')
      // un bouton dans une carte-lien (le cœur…) garde son propre clic
      const controle = e.target.closest('button, input, select, textarea, label')
      if (controle && a && a.contains(controle)) return
      if (!a || a.target === '_blank' || a.hasAttribute('download') || a.dataset.sansTransition !== undefined) return
      const url = new URL(a.href, location.href)
      if (url.origin !== location.origin || url.pathname.startsWith('/api') || url.pathname.startsWith('/media')) return
      const cible = url.pathname + url.search + url.hash
      if (cible === location.pathname + location.search + location.hash) return
      e.preventDefault()
      document.startViewTransition(() => { flushSync(() => navigate(cible)) })
    }
    document.addEventListener('click', surClic, true) // avant le Link de React Router
    return () => document.removeEventListener('click', surClic, true)
  }, [navigate])
  return null
}
