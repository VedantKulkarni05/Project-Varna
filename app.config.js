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
  return config
}
