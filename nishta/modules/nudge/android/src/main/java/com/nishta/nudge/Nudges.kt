package com.nishta.nudge

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.SharedPreferences
import android.media.AudioAttributes
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import org.json.JSONArray
import org.json.JSONObject

/**
 * The reminders of the coming days, kept on the phone. Only the next one is set as an alarm; when it
 * rings, whatever is due is shown and the one after it is set. Nothing here needs the app or internet.
 */
object Nudges {
  const val PREFS = "nishta_nudges"
  private const val EVERY = 10 * 60_000L // a "repeat" reminder comes back after this long
  private const val MOST = 12 // and at most this many times
  private const val OLD = 90 * 60_000L // after a phone was off, older ones are not shown any more

  private val LONG = longArrayOf(0, 700, 400, 700, 400)
  private val SHORT = longArrayOf(0, 250, 150, 250)
  private val WAYS = listOf(
    "n_both" to "Sound and vibration", "n_vib" to "Vibration only", "n_none" to "Silent",
    "f_both" to "Full screen, sound and vibration", "f_vib" to "Full screen, vibration only", "f_none" to "Full screen, silent"
  )

  fun prefs(c: Context): SharedPreferences = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  private fun list(c: Context): JSONArray = try {
    JSONArray(prefs(c).getString("list", "[]"))
  } catch (e: Exception) {
    JSONArray()
  }

  /** The app gives the whole list again after each change. What is on the screen and still wanted stays. */
  @Synchronized
  fun replace(c: Context, json: String, live: Set<String>) {
    val now = System.currentTimeMillis()
    val next = JSONArray(json)
    val keep = JSONArray()
    val old = list(c)
    for (i in 0 until old.length()) {
      val o = old.getJSONObject(i)
      if (o.optInt("shown") > 0) {
        if (live.contains(o.getString("key"))) keep.put(o) else cancel(c, o.getString("key"))
      }
    }
    val have = (0 until keep.length()).map { keep.getJSONObject(it).getString("key") }.toSet()
    for (i in 0 until next.length()) {
      val o = next.getJSONObject(i)
      if (!have.contains(o.getString("key")) && o.getLong("at") > now) keep.put(o)
    }
    save(c, keep)
    arm(c)
  }

  private fun save(c: Context, l: JSONArray) = prefs(c).edit().putString("list", l.toString()).commit()

  private fun alarmIntent(c: Context) = PendingIntent.getBroadcast(
    c, 1, Intent(c, TimeReceiver::class.java).setAction("com.nishta.nudge.TIME"),
    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
  )

  @Synchronized
  fun arm(c: Context) {
    val l = list(c)
    var first = Long.MAX_VALUE
    var ring = false
    for (i in 0 until l.length()) {
      val o = l.getJSONObject(i)
      val at = o.optLong("at", Long.MAX_VALUE)
      if (at in 1 until first) {
        first = at
        ring = o.optBoolean("full")
      }
    }
    val m = c.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    val p = alarmIntent(c)
    m.cancel(p)
    if (first == Long.MAX_VALUE) return
    val at = maxOf(first, System.currentTimeMillis() + 500)
    val exact = Build.VERSION.SDK_INT < 31 || m.canScheduleExactAlarms()
    try {
      if (exact && ring) {
        val open = c.packageManager.getLaunchIntentForPackage(c.packageName)
        val show = open?.let { PendingIntent.getActivity(c, 2, it, PendingIntent.FLAG_IMMUTABLE) }
        m.setAlarmClock(AlarmManager.AlarmClockInfo(at, show), p)
      } else if (exact) m.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, p)
      else m.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, p)
    } catch (e: SecurityException) {
      m.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, p)
    }
  }

  /** Shows what is due now. */
  @Synchronized
  fun ring(c: Context) {
    val now = System.currentTimeMillis()
    val l = list(c)
    val out = JSONArray()
    for (i in 0 until l.length()) {
      val o = l.getJSONObject(i)
      val at = o.optLong("at", 0)
      if (at > now + 1000 || at == 0L) {
        out.put(o)
        continue
      }
      val shown = o.optInt("shown")
      if (shown == 0 && now - at > OLD) continue
      show(c, o)
      o.put("shown", shown + 1)
      val back = o.optString("push") != "once" && shown + 1 < MOST
      o.put("at", if (back) now + EVERY else 0L)
      out.put(o)
    }
    save(c, out)
    arm(c)
  }

  @Synchronized
  fun snooze(c: Context, key: String, minutes: Int) {
    val l = list(c)
    for (i in 0 until l.length()) {
      val o = l.getJSONObject(i)
      if (o.getString("key") == key) o.put("at", System.currentTimeMillis() + minutes * 60_000L).put("shown", maxOf(1, o.optInt("shown") - 1))
    }
    save(c, l)
    cancel(c, key)
    arm(c)
  }

  /** An answer given on a notification. It waits here until the app's code has worked it in. */
  @Synchronized
  fun answer(c: Context, key: String, what: String) {
    val l = list(c)
    val out = JSONArray()
    var hit: JSONObject? = null
    for (i in 0 until l.length()) {
      val o = l.getJSONObject(i)
      if (o.getString("key") == key) hit = o else out.put(o)
    }
    save(c, out)
    cancel(c, key)
    arm(c)
    val o = hit ?: return
    val a = JSONArray(prefs(c).getString("answers", "[]"))
    a.put(JSONObject().put("id", o.optString("id")).put("day", o.optInt("day")).put("kind", o.optString("kind")).put("what", what))
    prefs(c).edit().putString("answers", a.toString()).commit()
  }

  @Synchronized
  fun take(c: Context): String {
    val a = prefs(c).getString("answers", "[]") ?: "[]"
    prefs(c).edit().putString("answers", "[]").commit()
    return a
  }

  // "i:water:20822#600" and the next one of the same day share one place on the screen
  private fun code(key: String) = key.replace(Regex("#\\d+"), "").hashCode()

  fun cancel(c: Context, key: String) = NotificationManagerCompat.from(c).cancel(code(key))

  private fun channels(c: Context) {
    if (Build.VERSION.SDK_INT < 26) return
    val m = c.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    // Android keeps sound and vibration with the channel, so each way to come has its own.
    if (m.getNotificationChannel("n_both") != null) return
    val alarm = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM) ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE)
    val note = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
    for ((id, name) in WAYS) {
      val full = id.startsWith("f_")
      val ch = NotificationChannel(id, name, NotificationManager.IMPORTANCE_HIGH)
      if (id.endsWith("both")) {
        ch.setSound(
          if (full) alarm else note,
          AudioAttributes.Builder().setUsage(if (full) AudioAttributes.USAGE_ALARM else AudioAttributes.USAGE_NOTIFICATION)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build()
        )
      } else ch.setSound(null, null)
      if (id.endsWith("none")) ch.enableVibration(false)
      else {
        ch.enableVibration(true)
        ch.vibrationPattern = if (full) LONG else SHORT
      }
      m.createNotificationChannel(ch)
    }
  }

  /** A sample of one way to come, after a moment to lock the phone. */
  fun tryOut(c: Context, full: Boolean, sound: String) {
    Handler(Looper.getMainLooper()).postDelayed({
      show(c, JSONObject().put("key", "try").put("kind", "try").put("title", "This is how it comes").put("text", "Answer it to close it").put("full", full).put("sound", sound))
    }, 5000)
  }

  private fun act(c: Context, key: String, what: String): PendingIntent {
    val i = Intent(c, TimeReceiver::class.java).setAction("com.nishta.nudge.ANSWER")
      .setData(Uri.parse("nudge://$what/" + Uri.encode(key))).putExtra("key", key).putExtra("what", what)
    return PendingIntent.getBroadcast(c, code(key + what), i, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
  }

  private fun show(c: Context, o: JSONObject) {
    channels(c)
    val key = o.getString("key")
    val full = o.optBoolean("full")
    val sound = o.optString("sound", "both").let { if (it == "vib" || it == "none") it else "both" }
    // "plain" says something some days before, so there is nothing to tick yet
    val item = o.optString("kind") == "item" && !o.optBoolean("plain")
    val open = Intent(Intent.ACTION_VIEW, Uri.parse(o.optString("to", "nishta://"))).setPackage(c.packageName)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
    val icon = c.resources.getIdentifier("nudge_icon", "drawable", c.packageName).takeIf { it != 0 } ?: android.R.drawable.ic_popup_reminder
    val b = NotificationCompat.Builder(c, (if (full) "f_" else "n_") + sound)
      .setSmallIcon(icon)
      .setColor(0xFF5B8F2B.toInt())
      .setContentTitle(o.optString("title"))
      .setContentText(o.optString("text"))
      .setStyle(NotificationCompat.BigTextStyle().bigText(o.optString("text")))
      .setContentIntent(PendingIntent.getActivity(c, code(key), open, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE))
      .setPriority(NotificationCompat.PRIORITY_MAX)
      .setCategory(if (full) NotificationCompat.CATEGORY_ALARM else NotificationCompat.CATEGORY_REMINDER)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setAutoCancel(!item)
      .setDeleteIntent(act(c, key, "swipe"))
    if (item) {
      b.addAction(0, "Done", act(c, key, "done"))
      b.addAction(0, "Snooze 15 min", act(c, key, "snooze"))
      if (o.optBoolean("many")) b.addAction(0, "Stop today", act(c, key, "skip"))
      else b.addAction(0, "Tomorrow", act(c, key, "tomorrow"))
    } else if (o.optString("kind") == "journal") {
      b.addAction(0, "Write", PendingIntent.getActivity(c, code(key), open, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE))
      b.addAction(0, "Not today", act(c, key, "skip"))
    } else if (o.optString("kind") == "product") b.addAction(0, "Later", act(c, key, "snooze"))
    if (Build.VERSION.SDK_INT < 26) {
      if (sound == "both") b.setSound(RingtoneManager.getDefaultUri(if (full) RingtoneManager.TYPE_ALARM else RingtoneManager.TYPE_NOTIFICATION))
      if (sound != "none") b.setVibrate(if (full) LONG else SHORT)
    }
    if (full) {
      val page = Intent(c, AlarmActivity::class.java).putExtra("key", key).putExtra("title", o.optString("title")).putExtra("text", o.optString("text"))
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
      b.setFullScreenIntent(PendingIntent.getActivity(c, code("full$key"), page, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE), true)
      b.setOngoing(true)
    }
    val n = b.build()
    if (full && sound != "none") n.flags = n.flags or Notification.FLAG_INSISTENT
    try {
      NotificationManagerCompat.from(c).notify(code(key), n)
    } catch (e: SecurityException) {
      // Notifications are not allowed. The settings page in the app says so.
    }
  }
}
