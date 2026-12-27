const { AndroidConfig, withAndroidManifest } = require('expo/config-plugins')

/**
 * Plugar o pedal (um teclado com setas) muda a configuração "navigation" do Android.
 * Sem declarar isso, o Android recria a tela do app, no meio do show.
 */
module.exports = config => withAndroidManifest(config, c => {
  const activity = AndroidConfig.Manifest.getMainActivityOrThrow(c.modResults)
  const changes = new Set(activity.$['android:configChanges'].split('|'))
  for (const x of ['navigation', 'touchscreen', 'density', 'fontScale']) changes.add(x)
  activity.$['android:configChanges'] = [...changes].join('|')
  return c
})
