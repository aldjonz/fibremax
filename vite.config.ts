import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { tokensToCss } from './src/design/tokens.ts'

const VIRTUAL_ID = 'virtual:fibremax-tokens.css'
const RESOLVED_ID = '\0' + VIRTUAL_ID

/** Serves the design tokens as CSS custom properties. */
function fibremaxTokens(): Plugin {
  return {
    name: 'fibremax-tokens',
    resolveId: (id) => (id === VIRTUAL_ID ? RESOLVED_ID : undefined),
    load: (id) => (id === RESOLVED_ID ? tokensToCss() : undefined),
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [fibremaxTokens(), react()],
  server: { host: true },
})
