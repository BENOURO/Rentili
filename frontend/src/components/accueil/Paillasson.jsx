import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useT } from '../../i18n'
import Porte from '../porte/Porte'
import { ACCUEIL } from '../porte/clous'

/** La nuit tombe, la lampe est allumée : on soulève le paillasson, la clé est dessous. Elle mène à l'inscription (ou au catalogue). */
export default function Paillasson({ cta }) {
  const t = useT()
  const [leve, setLeve] = useState(false)
  return (
    <section className="paillasson" aria-labelledby="pa-titre">
      <div className="wrap">
        <div className="paillasson-mot">
          <h2 id="pa-titre">{t('La clé est sous le paillasson.')}</h2>
          <p>{t("L'inscription est gratuite, demander n'engage à rien, et une réservation s'annule jusqu'au premier jour.")}</p>
          <Link className="btn jaune" to={cta.to} onMouseEnter={() => setLeve(true)} onMouseLeave={() => setLeve(false)} onFocus={() => setLeve(true)} onBlur={() => setLeve(false)}>{cta.label}</Link>
        </div>
        <div className={`paillasson-scene${leve ? ' leve' : ''}`}>
          <span className="paillasson-lampe" aria-hidden="true"><svg viewBox="0 0 40 70"><path className="fer" d="M20 0v9M6 24 20 9l14 15zM11 52h18l-2 7H13z" /><path className="verre" d="M9 24h22l-3 28H12z" /><path className="fer fil" d="M9 24l3 28M31 24l-3 28M20 24v28" /></svg></span>
          <Porte couleur="bleu" graine={ACCUEIL} heurtoirs ouverte={leve} />
          <button type="button" className="paillasson-tapis" onClick={() => setLeve((l) => !l)} aria-expanded={leve} aria-label={leve ? t('Reposer le paillasson') : t('Soulever le paillasson')}>
            <svg className="cle" viewBox="0 0 64 40" aria-hidden="true"><circle cx="16" cy="20" r="10.5" /><path d="M26.5 20H57M46 20v9M55 20v7" /></svg>
            <span className="tapis" lang="ar" dir="rtl">مرحبا</span>
          </button>
        </div>
      </div>
    </section>
  )
}
