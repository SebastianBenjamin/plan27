package com.nishta.nudge

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle

/** "Share to Nishta" in other apps. It keeps the text and opens the page that shows it; nothing is added here. */
class ShareActivity : Activity() {
  override fun onCreate(b: Bundle?) {
    super.onCreate(b)
    val t = try {
      read(intent)
    } catch (e: Exception) {
      null
    }
    Nudges.prefs(this).edit().putString(KEY, t?.take(MOST) ?: "").commit()
    startActivity(
      Intent(Intent.ACTION_VIEW, Uri.parse("nishta://import")).setPackage(packageName)
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
    )
    finish()
  }

  private fun read(i: Intent): String? {
    i.getCharSequenceExtra(Intent.EXTRA_TEXT)?.let { return it.toString() }
    @Suppress("DEPRECATION")
    val file = (i.getParcelableExtra(Intent.EXTRA_STREAM) as? Uri) ?: return null
    // Only what another app hands over, never a path to this app's own files
    return if (file.scheme == "content") readFile(this, file) else null
  }

  companion object {
    private const val KEY = "shared"
    private const val MOST = 200_000
    fun readFile(c: Context, file: Uri): String? = c.contentResolver.openInputStream(file)?.use { s ->
      val buf = ByteArray(MOST)
      var n = 0
      while (n < MOST) {
        val k = s.read(buf, n, MOST - n)
        if (k < 0) break
        n += k
      }
      String(buf, 0, n, Charsets.UTF_8)
    }

    fun take(c: Context): String? {
      val p = Nudges.prefs(c)
      val t = p.getString(KEY, null)
      if (t != null) p.edit().remove(KEY).commit()
      return t
    }
  }
}
