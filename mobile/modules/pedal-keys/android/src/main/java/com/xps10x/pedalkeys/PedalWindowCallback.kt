package com.xps10x.pedalkeys

import android.os.Build
import android.view.KeyEvent
import android.view.KeyboardShortcutGroup
import android.view.Menu
import android.view.SearchEvent
import android.view.Window
import androidx.annotation.RequiresApi

/**
 * Fica na frente da janela e captura as setas ← → antes de qualquer view. Sem isso o Android
 * usaria as setas para mover o foco entre os botões. Desligado, só repassa tudo.
 */
internal class PedalWindowCallback(
  private val inner: Window.Callback,
  val owner: Any,
  private val isActive: () -> Boolean,
  private val emit: (key: String, action: String, repeat: Boolean, time: Long) -> Unit,
) : Window.Callback by inner {
  /** Tecla cujo "apertar" foi capturado e cujo "soltar" ainda não chegou. */
  private var held: String? = null

  override fun dispatchKeyEvent(event: KeyEvent): Boolean {
    val key = when (event.keyCode) {
      KeyEvent.KEYCODE_DPAD_LEFT -> "ArrowLeft"
      KeyEvent.KEYCODE_DPAD_RIGHT -> "ArrowRight"
      else -> null
    }
    if (key == null || !isActive()) return inner.dispatchKeyEvent(event)
    when (event.action) {
      KeyEvent.ACTION_DOWN -> {
        held = key
        emit(key, "down", event.repeatCount > 0, event.eventTime)
      }
      KeyEvent.ACTION_UP -> {
        if (held == key) held = null
        emit(key, if (event.isCanceled) "cancel" else "up", false, event.eventTime)
      }
    }
    return true
  }

  override fun onWindowFocusChanged(hasFocus: Boolean) {
    val key = held
    if (!hasFocus && key != null) {
      // o "soltar" irá para outra janela (diálogo, barra de notificações)
      held = null
      emit(key, "cancel", false, android.os.SystemClock.uptimeMillis())
    }
    inner.onWindowFocusChanged(hasFocus)
  }

  // A delegação do Kotlin não repassa métodos default de interfaces Java: estes precisam ser explícitos.

  override fun onSearchRequested(searchEvent: SearchEvent?): Boolean = inner.onSearchRequested(searchEvent)

  override fun onProvideKeyboardShortcuts(data: MutableList<KeyboardShortcutGroup>?, menu: Menu?, deviceId: Int) =
    inner.onProvideKeyboardShortcuts(data, menu, deviceId)

  @RequiresApi(Build.VERSION_CODES.O)
  override fun onPointerCaptureChanged(hasCapture: Boolean) = inner.onPointerCaptureChanged(hasCapture)
}
