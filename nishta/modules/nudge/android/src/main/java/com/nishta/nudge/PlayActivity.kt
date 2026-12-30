package com.nishta.nudge

import android.app.Activity
import android.graphics.Color
import android.os.Bundle
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.FrameLayout
import android.widget.MediaController
import android.widget.Toast
import android.widget.VideoView

/** Plays a video inside Nishta, over the whole screen. */
class PlayActivity : Activity() {
  private var video: VideoView? = null
  override fun onCreate(b: Bundle?) {
    super.onCreate(b)
    if (intent.getBooleanExtra("secret", false)) window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    val v = VideoView(this)
    val box = FrameLayout(this).apply {
      setBackgroundColor(Color.BLACK)
      addView(v, FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.CENTER))
    }
    setContentView(box)
    @Suppress("DEPRECATION")
    box.systemUiVisibility = View.SYSTEM_UI_FLAG_FULLSCREEN or View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
    v.setMediaController(MediaController(this).apply { setAnchorView(v) })
    v.setOnErrorListener { _, _, _ ->
      Toast.makeText(this, "This video cannot be played on this phone", Toast.LENGTH_LONG).show()
      finish()
      true
    }
    v.setOnCompletionListener { finish() }
    v.setVideoPath(intent.getStringExtra("path"))
    if (b != null) v.seekTo(b.getInt("at"))
    v.start()
    video = v
  }
  override fun onSaveInstanceState(o: Bundle) { super.onSaveInstanceState(o); o.putInt("at", video?.currentPosition ?: 0) }
  override fun onStop() {
    super.onStop()
    // Left for another app: a video of the journal does not wait here
    if (!isChangingConfigurations) finish()
  }
}
