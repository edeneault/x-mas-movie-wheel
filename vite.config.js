import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Relative asset paths, so the build works at any host and path.
export default defineConfig({ base: './', plugins: [react()] })
