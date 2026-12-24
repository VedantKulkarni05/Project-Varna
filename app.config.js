module.exports = ({ config }) => {
  if (process.env.VARNA_PREVIEW === '1') {
    const syncUrl = process.env.VARNA_API_URL
    const demo = process.env.VARNA_SYNC_MODE === 'demo'
    if (!demo && process.env.VARNA_SYNC_MODE !== 'preview') throw new Error('Select demo or preview sync')
    if (!/^https:\/\/[a-z0-9-]+\.onrender\.com$/.test(syncUrl)) {
      throw new Error('Set VARNA_API_URL to the Render HTTPS origin without a trailing slash')
    }
    return {
      ...config,
      ...(demo ? { name: 'Varna Demo', scheme: 'varna-demo',
        android: { ...config.android, package: config.android.package + '.demo' } } : {}),
      extra: { ...config.extra, syncUrl, syncMode: demo ? 'demo' : 'preview' },
    }
  }
  if (process.env.VARNA_STAGING !== '1') return config
  const host = process.env.VARNA_HOST
  const syncClerkKey = process.env.VARNA_CLERK_PUBLISHABLE_KEY
  if (require('node:net').isIP(host) !== 4 || !syncClerkKey?.startsWith('pk_test_')) {
    throw new Error('Supply the staging IPv4 address and Clerk test publishable key')
  }
  return {
    ...config,
    name: 'Varna Staging',
    scheme: 'projectvarna-staging',
    android: { ...config.android, package: 'com.vedantkulkarni.projectvarna.staging' },
    plugins: [...config.plugins, './staging/withLocalTrust.js'],
    extra: { ...config.extra, syncStaging: true, syncUrl: 'https://' + host + ':8443', syncClerkKey },
  }
}
