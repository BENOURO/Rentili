import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client'
import { confettisDepuis } from './confettis'
import { useT } from '../i18n'

// « 2026-12-05 » → date locale (sans décalage de fuseau)
const versDate = (iso) => { const [a, m, j] = iso.split('-').map(Number); return new Date(a, m - 1, j) }
const nb = (x) => Number(x).toLocaleString('fr-FR', { maximumFractionDigits: 2 })

function periode(debut, fin, langue) {
  const f = (iso) => versDate(iso).toLocaleDateString(langue, { weekday: 'short', day: 'numeric', month: 'short' })
  return debut === fin ? f(debut) : `${f(debut)} → ${f(fin)}`
}

// premier message d'erreur renvoyé par le serveur (« L'objet est déjà réservé… »)
function messageErreur(err, t) {
  const d = err?.data
  if (d && typeof d === 'object') {
    const premier = Object.values(d).flat().find((v) => typeof v === 'string')
    if (premier) return t(premier)
  }
  return err?.status === 401 ? t('Connecte-toi pour envoyer la demande.') : t("La demande n'a pas pu être envoyée. Réessaie.")
}

/**
 * Carte de réservation proposée par Zven dans le chat : objet, dates, total, caution, et un bouton
 * qui envoie la vraie demande (POST /api/reservations/, avec toutes les vérifications du serveur).
 * `etat` est gardé dans le message pour survivre au changement de page.
 */
export default function ZvenReservation({ resa, etat, onEtat, onFermer, langue = 'fr-FR' }) {
  const t = useT()
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState('')
  const choix = resa.disponible ? resa : resa.alternative ? { ...resa, ...resa.alternative } : null

  async function confirmer(e) {
    const bouton = e?.currentTarget
    if (!choix || envoi) return
    setEnvoi(true); setErreur('')
    try {
      const r = await api('/reservations/', {
        method: 'POST',
        body: { annonce_id: resa.annonce_id, date_debut: choix.date_debut, date_fin: choix.date_fin, message: 'Demande envoyée depuis Zven.' },
      })
      onEtat({ envoyee: true, id: r.id })
      confettisDepuis(bouton)
    } catch (err) {
      setErreur(messageErreur(err, t))
    } finally { setEnvoi(false) }
  }

  const jours = choix ? Math.round((versDate(choix.date_fin) - versDate(choix.date_debut)) / 864e5) + 1 : resa.jours

  return (
    <div className={`zven-resa${etat?.envoyee ? ' envoyee' : ''}`}>
      <Link to={`/annonces/${resa.annonce_id}`} className="zven-resa-objet" onClick={onFermer}>
        {resa.photo ? <img src={resa.photo} alt="" /> : <span className="zven-vide" />}
        <span><b>{resa.titre}</b><span className="muted">{resa.ville}</span></span>
      </Link>

      {choix ? (
        <dl className="zven-resa-details">
          <div><dt>{resa.disponible ? t('Dates') : t('Dates libres')}</dt><dd>{periode(choix.date_debut, choix.date_fin, langue)}</dd></div>
          <div><dt>{t('{n} j', { n: jours })} × {nb(resa.prix_jour)} DT</dt><dd><b>{nb(choix.total)} DT</b></dd></div>
          <div><dt>{t('Caution (rendue)')}</dt><dd>{nb(resa.caution)} DT</dd></div>
        </dl>
      ) : (
        <p className="zven-resa-info">{t('Aucune date libre dans les semaines qui viennent.')}</p>
      )}

      {etat?.envoyee ? (
        <p className="zven-resa-ok" role="status">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12l5 5L20 7" /></svg>
          {t('Demande envoyée au propriétaire.')} <Link to="/reservations" onClick={onFermer}>{t('Voir mes réservations')}</Link>
        </p>
      ) : choix && (
        resa.connecte ? (
          <button type="button" className="zven-resa-btn" onClick={confirmer} disabled={envoi}>
            {envoi ? t('Envoi…') : resa.disponible ? t('Confirmer la demande') : t('Réserver ces dates')}
          </button>
        ) : (
          <Link className="zven-resa-btn" to="/connexion" onClick={onFermer}>{t('Se connecter pour réserver')}</Link>
        )
      )}
      {erreur && <p className="zven-resa-erreur" role="alert">{erreur}</p>}
      {!etat?.envoyee && choix && <p className="zven-resa-note">{t("Rien n'est payé avant l'accord du propriétaire.")}</p>}
    </div>
  )
}
