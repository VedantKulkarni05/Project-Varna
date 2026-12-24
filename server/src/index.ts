import { authenticate } from './auth.ts'
import { MongoClient } from 'mongodb'
import { api } from './api.ts'
import { syncStore } from './store.ts'

if (!process.env.CLERK_SECRET_KEY?.startsWith('sk_test_') ||
    !process.env.CLERK_PUBLISHABLE_KEY?.startsWith('pk_test_') || !process.env.MONGO_URI) {
  throw new Error('Configure the sync database and Clerk test instance')
}
const client = new MongoClient(process.env.MONGO_URI)
const mode = process.env.VARNA_SYNC_MODE ?? 'staging'
if (!['demo', 'preview', 'staging'].includes(mode)) throw new Error('Invalid sync mode')
const store = await syncStore(client, 'varna', mode === 'staging' ? '' : mode + '_')
  .catch(() => { throw new Error('Database unavailable. Check Atlas access and configuration.') })
const app = api(store, authenticate(), mode === 'preview')

async function erase() {
  try {
    await store.sweep()
  } catch {
    console.error('Cloud cleanup pending')
  } finally {
    setTimeout(erase, 2000)
  }
}
void erase()
app.listen(Number(process.env.PORT ?? 3000), '0.0.0.0')
