import express, { type RequestHandler, type ErrorRequestHandler } from 'express'
import { policy, isId, pageSize } from '../../src/sync/contract.ts'
import { Conflict, type Command, type Store } from './store.ts'

class Invalid extends Error {}

function counter(value: unknown) {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) throw new Invalid()
  return value
}

function queryNumber(value: unknown) {
  if (typeof value !== 'string' || !/^\d+$/.test(value)) throw new Invalid()
  return counter(Number(value))
}

function parse(action: Command['action'], body: Record<string, unknown>, preview: boolean): Command {
  const { consentVersion, valid } = policy(preview)
  if (!body || !isId(body.operation)) throw new Invalid()
  const command: Command = {
    action, operation: body.operation, generation: counter(body.generation), wipe: counter(body.wipe),
  }
  if (action === 'delete-scan') {
    if (!isId(body.id)) throw new Invalid()
    command.id = body.id
  }
  if (action === 'enable' || action === 'results') {
    if (action === 'enable') {
      if (body.consentVersion !== consentVersion) throw new Invalid()
      command.consentVersion = consentVersion
    }
    if (!Array.isArray(body.results) || body.results.length > (action === 'enable' ? 10 : pageSize)
        || !body.results.every(valid)) throw new Invalid()
    command.results = body.results
  }
  if (Object.keys(body).length !== Object.keys(command).length - 1) throw new Invalid()
  return command
}

export function api(store: Store, authenticate: RequestHandler, preview = false) {
  const base = preview ? '/v1/preview' : '/v1/sync'
  const app = express()
  app.disable('x-powered-by')
  app.get('/health', (_, res) => res.json({ ok: true, mode: preview ? 'preview' : 'synthetic' }))
  app.use(authenticate)
  app.use((req, res, next) => {
    res.set('Cache-Control', 'no-store')
    if (!res.locals.owner) return res.sendStatus(401)
    next()
  })
  app.use(express.json({ limit: '48kb' }))
  app.get(base + '/control', async (req, res) => {
    res.json(await store.control(res.locals.owner, queryNumber(req.query.after)))
  })
  app.get(base + '/results', async (req, res) => {
    res.json(await store.download(res.locals.owner, queryNumber(req.query.after),
      queryNumber(req.query.generation), queryNumber(req.query.wipe)))
  })
  for (const action of ['enable', 'disable', 'wipe', 'delete-scan', 'results'] as const) {
    app.post(base + '/' + action, async (req, res) => {
      await store.mutate(res.locals.owner, parse(action, req.body, preview))
      res.sendStatus(204)
    })
  }
  const errorHandler: ErrorRequestHandler = (error, req, res, next) => {
    if (error instanceof Conflict) return res.sendStatus(409)
    if (error instanceof Invalid || error.status === 400 || error.status === 413) return res.sendStatus(400)
    console.error('Sync request failed')
    res.sendStatus(503)
  }
  app.use(errorHandler)
  return app
}
