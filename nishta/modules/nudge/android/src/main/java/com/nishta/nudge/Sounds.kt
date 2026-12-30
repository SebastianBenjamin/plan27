package com.nishta.nudge

import android.content.Context
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.media.MediaRecorder
import android.os.Build
import org.json.JSONObject
import java.io.File

/** One recording and one thing playing at a time. */
object Sounds {
  private var rec: MediaRecorder? = null
  private var file: File? = null
  private var play: MediaPlayer? = null
  private var path = ""

  fun start(c: Context): Boolean {
    drop()
    stop()
    val f = File(Books.passing(c), "voice.m4a")
    @Suppress("DEPRECATION")
    val r = if (Build.VERSION.SDK_INT >= 31) MediaRecorder(c) else MediaRecorder()
    return try {
      r.setAudioSource(MediaRecorder.AudioSource.MIC)
      r.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4)
      r.setAudioEncoder(MediaRecorder.AudioEncoder.AAC)
      r.setAudioChannels(1)
      r.setAudioSamplingRate(44100)
      r.setAudioEncodingBitRate(96000)
      r.setOutputFile(f.path)
      r.prepare()
      r.start()
      rec = r
      file = f
      true
    } catch (e: Exception) {
      try { r.release() } catch (x: Exception) { }
      f.delete()
      false
    }
  }
  fun hold(on: Boolean): Boolean = try { rec?.let { if (on) it.pause() else it.resume(); true } ?: false } catch (e: Exception) { false }
  /** How loud it is, 0 to 1 */
  fun loud(): Double = try { rec?.maxAmplitude?.let { Math.sqrt(minOf(1.0, it / 18000.0)) } ?: 0.0 } catch (e: Exception) { 0.0 }
  /** Ends the recording. The path is empty when nothing was recorded. */
  fun finish(): String {
    val r = rec ?: return ""
    rec = null
    return try { r.stop(); file?.path ?: "" } catch (e: Exception) { file?.delete(); "" } finally { r.release() }
  }
  fun drop() { finish(); file?.delete(); file = null }

  fun play(p: String, at: Double): Boolean {
    if (path == p && play != null) { play!!.start(); return true }
    stop()
    val m = MediaPlayer()
    return try {
      m.setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build())
      m.setDataSource(p)
      m.prepare()
      if (at > 0) m.seekTo((at * 1000).toInt())
      m.start()
      play = m
      path = p
      true
    } catch (e: Exception) { m.release(); false }
  }
  fun pause() { try { play?.takeIf { it.isPlaying }?.pause() } catch (e: Exception) { } }
  fun seek(at: Double) { try { play?.seekTo((at * 1000).toInt()) } catch (e: Exception) { } }
  fun stop() { try { play?.release() } catch (e: Exception) { }; play = null; path = "" }
  fun where(): String {
    val m = play
    return try {
      JSONObject().put("on", m?.isPlaying ?: false).put("path", path).put("at", (m?.currentPosition ?: 0) / 1000.0).put("secs", (m?.duration ?: 0) / 1000.0).toString()
    } catch (e: Exception) { "{\"on\":false,\"path\":\"\",\"at\":0,\"secs\":0}" }
  }
}
