// Reserve the preview URL without initializing Clerk, MongoDB or any sync routes.
import { createServer } from 'node:http'

createServer((request, response) => {
  const health = request.method === 'GET' && request.url === '/health'
  response.writeHead(health ? 200 : 503, {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
  })
  response.end(JSON.stringify({ mode: 'standby', syncAvailable: false }))
}).listen(Number(process.env.PORT ?? 3000), '0.0.0.0')
