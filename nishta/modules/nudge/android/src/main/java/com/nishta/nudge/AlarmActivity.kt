package com.nishta.nudge

import android.app.Activity
import android.app.KeyguardManager
import android.content.Context
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Bundle
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView

/** The full screen of an alarm. It opens over the lock screen and shows only what the notification shows. */
class AlarmActivity : Activity() {
  private fun dp(n: Int) = (n * resources.displayMetrics.density).toInt()

  override fun onCreate(b: Bundle?) {
    super.onCreate(b)
    if (Build.VERSION.SDK_INT >= 27) {
      setShowWhenLocked(true)
      setTurnScreenOn(true)
    } else {
      @Suppress("DEPRECATION")
      window.addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON)
    }
    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    draw()
  }

  override fun onNewIntent(i: android.content.Intent) {
    super.onNewIntent(i)
    intent = i
    draw()
  }

  private fun draw() {
    val key = intent.getStringExtra("key") ?: return finish()
    val box = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER_VERTICAL
      setBackgroundColor(Color.parseColor("#0f1416"))
      setPadding(dp(28), dp(48), dp(28), dp(48))
    }
    fun words(t: String, size: Float, color: String, bold: Boolean) = TextView(this).apply {
      text = t
      textSize = size
      setTextColor(Color.parseColor(color))
      if (bold) typeface = Typeface.DEFAULT_BOLD
    }
    fun button(t: String, bg: String, ink: String, f: () -> Unit) = Button(this).apply {
      text = t
      isAllCaps = false
      textSize = 19f
      setTextColor(Color.parseColor(ink))
      background = GradientDrawable().apply {
        cornerRadius = dp(32).toFloat()
        setColor(Color.parseColor(bg))
      }
      stateListAnimator = null
      layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(64)).apply { topMargin = dp(12) }
      setOnClickListener { f(); finishAndRemoveTask() }
    }
    box.addView(words(intent.getStringExtra("title") ?: "", 40f, "#f1f5f3", true))
    box.addView(words(intent.getStringExtra("text") ?: "", 18f, "#a5b1ad", false))
    box.addView(View(this), LinearLayout.LayoutParams(1, dp(48)))
    box.addView(button("Done", "#b9f27c", "#14210a") { Nudges.answer(this, key, "done"); AnswerService.wake(this) })
    box.addView(button("Snooze 10 min", "#2a3538", "#f1f5f3") { Nudges.snooze(this, key, 10) })
    box.addView(button("Skip today", "#2a3538", "#f1f5f3") { Nudges.answer(this, key, "skip"); AnswerService.wake(this) })
    setContentView(box)
  }
}
