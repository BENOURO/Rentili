import { useT } from '../../i18n'

const FILTRES = [['all', 'Tous'], ['positive', 'Positifs'], ['low', 'À améliorer']]

export default function ReviewToolbar({ search, filter, onSearchChange, onFilterChange }) {
  const t = useT()
  return (
    <div className="livre-outils">
      <input className="input" type="search" value={search} onChange={(event) => onSearchChange(event.target.value)}
        placeholder={t('Rechercher un objet ou un avis')} aria-label={t('Rechercher un objet ou un avis')} />
      <div className="filtres" role="group" aria-label={t('Filtrer les avis')}>
        {FILTRES.map(([cle, nom]) => <button key={cle} className={filter === cle ? 'on' : ''} aria-pressed={filter === cle} type="button" onClick={() => onFilterChange(cle)}>{t(nom)}</button>)}
      </div>
    </div>
  )
}
