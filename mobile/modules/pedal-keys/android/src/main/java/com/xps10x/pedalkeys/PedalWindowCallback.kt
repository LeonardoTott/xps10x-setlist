package com.xps10x.pedalkeys

import android.os.Build
import android.os.SystemClock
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
  /** Desde quando (uptimeMillis) as setas são capturadas; null = desligado. */
  private val activeSince: () -> Long?,
  private val emit: (key: String, action: String, repeat: Boolean, time: Long) -> Unit,
) : Window.Callback by inner {
  /** Tecla cujo "apertar" foi capturado e cujo "soltar" ainda não chegou. */
  private var held: String? = null
  private var focusedSince = 0L

  override fun dispatchKeyEvent(event: KeyEvent): Boolean {
    val key = when (event.keyCode) {
      KeyEvent.KEYCODE_DPAD_LEFT -> "ArrowLeft"
      KeyEvent.KEYCODE_DPAD_RIGHT -> "ArrowRight"
      else -> null
    }
    val since = activeSince()
    if (key == null || since == null) return inner.dispatchKeyEvent(event)
    recoverLostDown(key, event, since)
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

  /**
   * Depois de um toque na tela, o Android usa a primeira seta para sair do "modo toque" e não
   * entrega o "apertar" dela, só as repetições e o "soltar". Refaz o que faltou, no horário certo.
   * Uma pisada que começou antes de escutarmos, ou em outra janela, continua de fora.
   */
  private fun recoverLostDown(key: String, event: KeyEvent, since: Long) {
    val lost = held != key && !event.isCanceled &&
      (event.action == KeyEvent.ACTION_UP || (event.action == KeyEvent.ACTION_DOWN && event.repeatCount > 0))
    if (lost && event.downTime >= maxOf(since, focusedSince)) {
      held = key
      emit(key, "down", false, event.downTime)
    }
  }

  override fun onWindowFocusChanged(hasFocus: Boolean) {
    if (hasFocus) focusedSince = SystemClock.uptimeMillis()
    val key = held
    if (!hasFocus && key != null) {
      // o "soltar" irá para outra janela (diálogo, barra de notificações)
      held = null
      emit(key, "cancel", false, SystemClock.uptimeMillis())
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
