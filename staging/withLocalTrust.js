const { withDangerousMod, withAndroidManifest } = require('expo/config-plugins')
const fs = require('node:fs/promises')
const path = require('node:path')

module.exports = function withLocalTrust(config) {
  config = withAndroidManifest(config, mod => {
    mod.modResults.manifest.application[0].$['android:networkSecurityConfig'] = '@xml/varna_network'
    return mod
  })
  return withDangerousMod(config, ['android', async mod => {
    const root = path.join(mod.modRequest.platformProjectRoot, 'app/src')
    const xml = path.join(root, 'main/res/xml')
    const raw = path.join(root, 'debug/res/raw')
    await fs.mkdir(xml, { recursive: true })
    await fs.mkdir(raw, { recursive: true })
    await fs.writeFile(path.join(xml, 'varna_network.xml'), '<network-security-config/>')
    const debug = path.join(root, 'debug/res/xml')
    await fs.mkdir(debug, { recursive: true })
    const certificate = await fs.readFile(process.env.VARNA_CA_FILE || path.join(__dirname, 'root.pem'), 'utf8')
    if (!/^-----BEGIN CERTIFICATE-----[A-Za-z0-9+/=\s]+-----END CERTIFICATE-----$/.test(certificate.trim())) {
      throw new Error('Use the single public Caddy root certificate for VARNA_CA_FILE')
    }
    await fs.writeFile(path.join(raw, 'varna_ca.pem'), certificate)
    await fs.writeFile(path.join(debug, 'varna_network.xml'), `<network-security-config>
  <base-config cleartextTrafficPermitted="true"/>
  <debug-overrides>
    <trust-anchors><certificates src="@raw/varna_ca"/></trust-anchors>
  </debug-overrides>
</network-security-config>`)
    return mod
  }])
}
