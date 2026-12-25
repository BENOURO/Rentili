import process from 'node:process'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// L'adresse de Django. On peut la changer pour lancer deux versions du site côte à côte :
//   set RENTILI_API=http://127.0.0.1:8010   puis   npm run dev -- --port 5180
const API = process.env.RENTILI_API || 'http://127.0.0.1:8001'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // En développement, le front appelle /api/... : Vite transmet au backend Django (pas de souci de CORS).
    proxy: {
      '/ws': { target: API.replace(/^http/, 'ws'), ws: true },
      // l'hôte est gardé : Django renvoie des photos à l'adresse du site, visibles aussi depuis un téléphone sur le même Wi-Fi
      '/api': { target: API },
      '/media': { target: API },
    },
  },
})
