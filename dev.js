import './server.js'
import { createServer } from 'vite'

const vite = await createServer({
  server: {
    host: process.argv.includes('--host'),
  },
})
await vite.listen()
vite.printUrls()
