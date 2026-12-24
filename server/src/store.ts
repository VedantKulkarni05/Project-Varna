import { MongoClient, type ClientSession } from 'mongodb'
import { pageSize, type Control, type Result } from '../../src/sync/contract.ts'

interface Account {
  _id: string
  generation: number
  wipe: number
  state: Control['state']
  enabledBy: string | null
  consentAt: string | null
  consentVersion: string | null
  sequence: number
}

export class Conflict extends Error {}

export interface Command {
  action: 'enable' | 'disable' | 'wipe' | 'delete-scan' | 'results'
  operation: string
  generation: number
  wipe: number
  results?: Result[]
  id?: string
  consentVersion?: string
}

export async function syncStore(client: MongoClient, prefix = 'varna', namespace = '') {
  const controlDb = client.db(prefix + '_control')
  const accounts = controlDb.collection<Account>(namespace + 'accounts')
  const receipts = controlDb.collection<{ owner: string, operation: string, action: string }>(namespace + 'operations')
  const deletions = controlDb.collection<{ owner: string, id: string, sequence: number }>(namespace + 'deletions')
  const results = client.db(prefix + '_results').collection<{
    owner: string, generation: number, sequence: number, result: Result
  }>(namespace + 'results')
  await results.createIndex({ owner: 1, 'result.id': 1 }, { unique: true })
  await results.createIndex({ owner: 1, generation: 1, sequence: 1 })
  await receipts.createIndex({ owner: 1, operation: 1 }, { unique: true })
  await deletions.createIndex({ owner: 1, id: 1 }, { unique: true })
  await deletions.createIndex({ owner: 1, sequence: 1 })

  async function ensure(owner: string) {
    await accounts.updateOne({ _id: owner }, { $setOnInsert: {
      generation: 0, wipe: 0, sequence: 0, state: 'off', enabledBy: null, consentAt: null, consentVersion: null,
    } }, { upsert: true })
  }

  function transaction<T>(work: (session: ClientSession) => Promise<T>) {
    return client.withSession(session => session.withTransaction(() => work(session), {
      readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' },
    }))
  }

  async function control(owner: string, after: number): Promise<Control> {
    await ensure(owner)
    return transaction(async session => {
      const account = await accounts.findOne({ _id: owner }, { session })
      if (!account) throw new Conflict()
      const { generation, wipe, state, enabledBy, consentAt } = account
      const notices = await deletions.find({ owner, sequence: { $gt: after } }, { session })
        .sort({ sequence: 1 }).limit(pageSize).toArray()
      return { generation, wipe, state, enabledBy, consentAt, deleted: notices.map(row => row.id),
        cursor: notices.at(-1)?.sequence ?? after }
    })
  }

  async function download(owner: string, after: number, generation: number, wipe: number) {
    return transaction(async session => {
      const active = await accounts.findOne({ _id: owner, generation, wipe, state: 'enabled' }, { session })
      if (!active) throw new Conflict()
      const batch = await results.find({ owner, generation, sequence: { $gt: after } }, { session })
        .sort({ sequence: 1 }).limit(pageSize).toArray()
      return { results: batch.map(row => row.result), cursor: batch.at(-1)?.sequence ?? after }
    })
  }

  async function mutate(owner: string, request: Command) {
    await ensure(owner)
    const { action, operation } = request
    return transaction(async session => {
      const account = await accounts.findOne({ _id: owner }, { session })
      if (!account) throw new Conflict()
      const done = await receipts.findOne({ owner, operation }, { session })
      if (done) {
        if (done.action !== action) throw new Conflict()
        return
      }
      if (request.wipe !== account.wipe) throw new Conflict()
      if (action !== 'wipe' && action !== 'delete-scan' && account.generation !== request.generation) {
        throw new Conflict()
      }
      if (action === 'wipe' || action === 'disable') {
        if (action === 'wipe') account.wipe++
        account.state = 'erasing'
        account.generation++
        account.enabledBy = null
        account.consentAt = null
        account.consentVersion = null
      } else if (action === 'delete-scan') {
        const id = request.id!
        await deletions.updateOne({ owner, id }, { $setOnInsert: {
          owner, id, sequence: ++account.sequence,
        } }, { session, upsert: true })
        await results.deleteOne({ owner, 'result.id': id }, { session })
      } else {
        if (action === 'enable') {
          if (account.state !== 'off') throw new Conflict()
          account.generation++
          account.state = 'enabled'
          account.enabledBy = operation
          account.consentAt = new Date().toISOString()
          account.consentVersion = request.consentVersion!
        }
        if (account.state !== 'enabled') throw new Conflict()
        for (const result of request.results!) {
          if (await deletions.findOne({ owner, id: result.id }, { session })) continue
          await results.updateOne({ owner, 'result.id': result.id }, { $setOnInsert: {
            owner, generation: account.generation, result, sequence: ++account.sequence,
          } }, { session, upsert: true })
        }
      }
      await accounts.replaceOne({ _id: owner }, account, { session })
      await receipts.insertOne({ owner, operation, action }, { session })
    })
  }

  // The erasing state is the durable job. Check its generation inside every batch.
  async function sweep() {
    for await (const account of accounts.find({ state: 'erasing' })) {
      const owner = account._id
      await transaction(async session => {
        const filter = { _id: owner, generation: account.generation, state: 'erasing' as const }
        if (!await accounts.findOne(filter, { session })) return
        const rows = await results.find({ owner }, { session }).limit(100).toArray()
        if (rows.length) {
          await results.deleteMany({ owner, _id: { $in: rows.map(row => row._id) } }, { session })
        } else {
          await accounts.updateOne(filter, { $set: { state: 'off' } }, { session })
        }
      })
    }
  }
  return { control, download, mutate, sweep, accounts, results, deletions, transaction }
}

export type Store = Awaited<ReturnType<typeof syncStore>>
