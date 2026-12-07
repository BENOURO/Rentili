import { createAvatar } from '@bible-strong/avatar-react'
import cloudee from '../assets/cloudee.avatar.json'
import heureux from '../assets/happy-drawn.face.json'
import { bibliotheque } from './mascotteLibrary'

// Cloudee, le cousin de Kirby (page de connexion). Son visage dessiné « happy-drawn » vient d'Avatar Lab.
const Cloudee = createAvatar(cloudee)
export default Cloudee
export const CLOUDEE_LIBRARY = bibliotheque([heureux])
