import { MongoClient } from 'mongodb'
import { syncStore } from './store.ts'
import { snapshots } from './backup.ts'

const [, , action, name] = process.argv
if (!process.env.MONGO_URI || !name || (action !== 'save' && action !== 'restore')) {
  throw new Error('Use snapshot save or restore with a snapshot name')
}
const client = new MongoClient(process.env.MONGO_URI)
try {
  const backup = await snapshots(client, await syncStore(client))
  await backup[action](name)
} finally {
  await client.close()
}
