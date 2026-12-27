package com.xps10x.pedalkeys

import android.os.SystemClock
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** Entrega ao app as pisadas do pedal Bluetooth, que se apresenta como teclado e manda as setas ← →. */
class PedalKeysModule : Module() {
  @Volatile private var active = false

  override fun definition() = ModuleDefinition {
    Name("PedalKeys")

    Events("onPedalKey")

    Function("start") {
      active = true
      install()
    }

    Function("stop") {
      active = false
    }

    // mesmo relógio de KeyEvent.eventTime
    Function("now") {
      SystemClock.uptimeMillis().toDouble()
    }

    // o Android pode ter recriado a tela enquanto o app estava em segundo plano
    OnActivityEntersForeground {
      if (active) install()
    }

    OnDestroy {
      active = false
    }
  }

  private fun install() {
    val activity = appContext.currentActivity ?: return
    activity.runOnUiThread {
      val current = activity.window.callback
      if (current is PedalWindowCallback && current.owner === this) return@runOnUiThread
      activity.window.callback = PedalWindowCallback(current, this, { active }) { key, action, repeat, time ->
        sendEvent(
          "onPedalKey",
          mapOf("key" to key, "action" to action, "repeat" to repeat, "time" to time.toDouble()),
        )
      }
    }
  }
}
