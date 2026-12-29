package com.nishta.nudge

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import com.facebook.react.HeadlessJsTaskService
import com.facebook.react.bridge.Arguments
import com.facebook.react.jstasks.HeadlessJsTaskConfig

/** The time of a reminder has come, or a button on one was tapped. */
class TimeReceiver : BroadcastReceiver() {
  override fun onReceive(c: Context, i: Intent) {
    if (i.action == "com.nishta.nudge.TIME") return Nudges.ring(c)
    val key = i.getStringExtra("key") ?: return
    when (val what = i.getStringExtra("what")) {
      "snooze" -> Nudges.snooze(c, key, 15)
      // Swiping one away is not an answer: a "repeat" reminder comes back.
      "swipe", null -> Unit
      else -> {
        Nudges.answer(c, key, what)
        AnswerService.wake(c)
      }
    }
  }
}

/** Alarms are lost when the phone restarts, the clock changes or the app is updated, so they are set again. */
class BootReceiver : BroadcastReceiver() {
  override fun onReceive(c: Context, i: Intent) = Nudges.ring(c)
}

/** Lets the app's own code work in an answer without opening the app, so widgets show it at once. */
class AnswerService : HeadlessJsTaskService() {
  override fun getTaskConfig(i: Intent?): HeadlessJsTaskConfig =
    HeadlessJsTaskConfig("NishtaAnswer", Arguments.createMap(), 20000, true)

  companion object {
    fun wake(c: Context) {
      try {
        c.startService(Intent(c, AnswerService::class.java))
        HeadlessJsTaskService.acquireWakeLockNow(c)
      } catch (e: Exception) {
        // Not allowed right now. The answer is kept and worked in when the app or a widget runs next.
      }
    }
  }
}
