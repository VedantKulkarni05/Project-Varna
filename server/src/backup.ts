import { MongoClient } from 'mongodb'
import type { Result } from '../../src/sync/contract.ts'
import type { Store } from './store.ts'

// A snapshot holds only disposable results. Keep the live control database authoritative.
export async function snapshots(client: MongoClient, store: Store, prefix = 'varna') {
  type Row = { owner: string, generation: number, result: Result }
  const copies = client.db(prefix + '_backup').collection<{
    name: string, expires: Date, row: Row
  }>('snapshots')
  await copies.createIndex({ expires: 1 }, { expireAfterSeconds: 0 })
  async function save(name: string) {
    // Leave a day of margin for Mongo's asynchronous TTL cleanup.
    const expires = new Date(Date.now() + 6 * 86400000)
    for await (const row of store.results.find()) {
      await copies.insertOne({ name, expires, row })
    }
  }
  async function restore(name: string) {
    for await (const { row } of copies.find({ name, expires: { $gt: new Date() } })) {
      await store.transaction(async session => {
        const { owner, generation, result } = row
        const active = await store.accounts.findOneAndUpdate(
          { _id: owner, state: 'enabled', generation }, { $inc: { sequence: 1 } },
          { session, returnDocument: 'after' })
        if (!active || await store.deletions.findOne({ owner, id: result.id }, { session })) return
        await store.results.updateOne({ owner, 'result.id': result.id },
          { $setOnInsert: { owner, generation, result, sequence: active.sequence } }, { session, upsert: true })
      })
    }
  }
  return { save, restore }
}
