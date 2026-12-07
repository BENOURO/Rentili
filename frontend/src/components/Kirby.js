import { createAvatar } from '@bible-strong/avatar-react'
import kirby from '../assets/kirby.avatar.json'
import { bibliotheque } from './mascotteLibrary'

// Le fichier du personnage (exporté d'Avatar Lab) est vérifié une seule fois, au chargement.
const Kirby = createAvatar(kirby)
export default Kirby
export const KIRBY_LIBRARY = bibliotheque()
