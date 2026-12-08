import { Navigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'

/** Pages des membres (objets, réservations, messages…) : l'administrateur est renvoyé vers son espace. */
export default function PasPourAdmin({ children }) {
  const { user } = useAuth()
  if (user?.is_staff) return <Navigate to="/administration" replace />
  return children
}
