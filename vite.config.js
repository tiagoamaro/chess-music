import { defineConfig } from 'vite'
import pkg from './package.json' with { type: 'json' }

export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? '/chess-music/' : '/',
  build: {
    outDir: 'docs',
    license: { fileName: 'licenses.md' },
  },
  plugins: [{
    name: 'release-version',
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'version.json',
        source: JSON.stringify({ version: pkg.version }) + '\n',
      })
    },
  }],
}))
