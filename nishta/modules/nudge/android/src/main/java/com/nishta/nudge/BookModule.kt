package com.nishta.nudge

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.MediaStore
import android.view.WindowManager
import com.facebook.react.uimanager.util.ReactFindViewUtil
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.IOException

private const val PICK = 7431
private const val SAVE = 7432

class BookModule : Module() {
  private var waiting: Promise? = null
  private var shot: File? = null
  private val c: Context
    get() = appContext.reactContext?.applicationContext ?: throw Exceptions.ReactContextLost()

  /** Short words that the app turns into a sentence: full, locked, gone, password, kind */
  private fun <T> safely(f: () -> T): T = try { f() } catch (e: OutOfMemoryError) {
    throw CodedException("nishta", "NISHTA:memory", null)
  } catch (e: IOException) {
    throw CodedException("nishta", "NISHTA:" + (if (e.message?.contains("ENOSPC") == true) "full" else e.message), e)
  }

  private fun ask(p: Promise, i: Intent, code: Int) {
    val a = appContext.currentActivity
    if (a == null) return p.resolve("[]")
    waiting?.resolve("[]")
    waiting = p
    try { a.startActivityForResult(i, code) } catch (e: Exception) { waiting = null; p.resolve("[]") }
  }

  override fun definition() = ModuleDefinition {
    Name("NishtaBook")
    OnCreate { try { Books.empty(Books.shown(c)); CopyFile.drop(c) } catch (e: Exception) { } }

    // ---------- Pages
    Function("read") { name: String -> safely { Books.read(c, name) } }
    Function("write") { name: String, text: String -> safely { Books.write(c, name, text) } }
    Function("drop") { name: String -> File(Books.boxes(c), Books.safe(name)).delete(); Unit }
    Function("names") { Books.boxes(c).list()?.filter { !it.endsWith(".tmp") } ?: emptyList<String>() }
    Function("owners") { Books.owners(c) }
    Function("erase") { all: Boolean -> Books.erase(c, all) }
    Function("hide") { Sounds.stop(); Books.empty(Books.shown(c)) }
    Function("clean") { Books.empty(Books.passing(c)) }

    // ---------- Media
    AsyncFunction("pick") { what: String, promise: Promise ->
      shot = null
      val i = when (what) {
        "photo", "video" -> {
          val f = Books.pass(c, if (what == "photo") "photo.jpg" else "video.mp4")
          shot = f
          val u = Books.uri(c, f)
          Intent(if (what == "photo") MediaStore.ACTION_IMAGE_CAPTURE else MediaStore.ACTION_VIDEO_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, u)
            .addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION or Intent.FLAG_GRANT_READ_URI_PERMISSION).apply { clipData = android.content.ClipData.newRawUri("", u) }
        }
        "gallery", "picture" -> {
          val many = what == "gallery"
          if (Build.VERSION.SDK_INT >= 33) Intent(MediaStore.ACTION_PICK_IMAGES).apply {
            if (many) putExtra(MediaStore.EXTRA_PICK_IMAGES_MAX, 10) else type = "image/*"
          } else Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(if (many) "*/*" else "image/*").apply {
            if (many) putExtra(Intent.EXTRA_MIME_TYPES, arrayOf("image/*", "video/*")).putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
          }
        }
        else -> Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE, what == "files")
      }
      ask(promise, i, PICK)
    }.runOnQueue(Queues.MAIN)
    OnActivityResult { _, r ->
      if (r.requestCode == PICK || r.requestCode == SAVE) {
        val p = waiting
        waiting = null
        val out = JSONArray()
        val f = shot
        shot = null
        if (r.resultCode == Activity.RESULT_OK) {
          val l = ArrayList<Uri>()
          r.data?.clipData?.let { k -> if (f == null) for (n in 0 until k.itemCount) l.add(k.getItemAt(n).uri) }
          if (l.isEmpty() && f == null) r.data?.data?.let { l.add(it) }
          if (f != null && f.length() > 0) l.add(Uri.fromFile(f))
          l.distinct().forEach { u ->
            // A file to save to has no name to ask for yet
            if (r.requestCode == SAVE) out.put(JSONObject().put("uri", u.toString()).put("name", "").put("size", 0).put("mime", ""))
            else if (u.scheme == "content" || f != null) out.put(Books.about(c, u))
          }
        }
        p?.resolve(out.toString())
      }
    }
    AsyncFunction("add") { uri: String, owner: String, id: String -> safely { Books.add(c, Uri.parse(uri), owner, id).toString() }.also { Books.used(c, Uri.parse(uri)) } }
    AsyncFunction("show") { owner: String, id: String, end: String -> safely { Books.show(c, owner, id, end) } }
    AsyncFunction("move") { ids: List<String>, from: String, to: String -> safely { Books.move(c, ids, from, to) } }
    Function("sweep") { owner: String, keep: List<String> -> Books.sweep(c, owner, keep.toSet()) }
    Function("free") { c.filesDir.usableSpace.toDouble() }
    AsyncFunction("video") { path: String, secret: Boolean ->
      Sounds.stop()
      val i = Intent(c, PlayActivity::class.java).putExtra("path", path).putExtra("secret", secret)
      appContext.currentActivity?.startActivity(i) ?: c.startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
      Unit
    }.runOnQueue(Queues.MAIN)
    /** Gives a file to another app. False: no app on the phone can open it. */
    AsyncFunction("openOut") { owner: String, id: String, name: String, mime: String ->
      safely {
        val f = Books.pass(c, name, owner != Books.OPEN)
        Books.into(f) { o -> Books.source(c, owner, id).use { it.copyTo(o, 65536) } }
        try {
          (appContext.currentActivity ?: throw IOException("gone")).startActivity(Books.view(c, f, mime))
          true
        } catch (e: android.content.ActivityNotFoundException) { false }
      }
    }

    // ---------- Voice
    AsyncFunction("recStart") { Sounds.start(c) }.runOnQueue(Queues.MAIN)
    Function("recHold") { on: Boolean -> Sounds.hold(on) }
    Function("recLoud") { Sounds.loud() }
    Function("recStop") { Sounds.finish().let { if (it.isEmpty()) "" else Uri.fromFile(File(it)).toString() } }
    Function("recDrop") { Sounds.drop() }
    AsyncFunction("play") { path: String, at: Double -> Sounds.play(path, at) }.runOnQueue(Queues.MAIN)
    Function("pause") { Sounds.pause() }
    Function("seek") { at: Double -> Sounds.seek(at) }
    Function("stop") { Sounds.stop() }
    Function("where") { Sounds.where() }
    AsyncFunction("awake") { on: Boolean ->
      appContext.currentActivity?.window?.let { if (on) it.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) else it.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) }
      Unit
    }.runOnQueue(Queues.MAIN)

    // ---------- Paper
    /** Takes a photo in, finds the corners. Gives back a file to show and the corners. */
    AsyncFunction("paper") { uri: String ->
      safely {
        val b = Books.photo(c, Uri.parse(uri))
        Books.used(c, Uri.parse(uri))
        val f = File(Books.shown(c), "paper-" + System.nanoTime().toString(36) + ".jpg")
        f.writeBytes(Books.jpeg(b, 92))
        JSONObject().put("path", f.path).put("w", b.width).put("h", b.height).put("q", JSONArray(Paper.corners(b).toList())).toString()
      }
    }
    AsyncFunction("paperLook") { path: String, look: String ->
      safely {
        val f = File(path + "." + Books.safe(look) + ".jpg")
        if (!f.exists()) f.writeBytes(Books.jpeg(Paper.look(Books.photo(c, Uri.fromFile(File(path)), 1200), look), 85))
        f.path
      }
    }
    AsyncFunction("paperCut") { path: String, q: List<Double>, look: String ->
      safely {
        val b = Paper.look(Paper.straight(Books.photo(c, Uri.fromFile(File(path))), q.toDoubleArray()), look)
        val f = File(Books.shown(c), "cut-" + System.nanoTime().toString(36) + ".jpg")
        f.writeBytes(Books.jpeg(b, 90))
        Uri.fromFile(f).toString()
      }
    }

    // ---------- Out of the app
    AsyncFunction("print") { view: String, pdf: Boolean, cuts: List<Double>, name: String ->
      val a = appContext.currentActivity ?: throw CodedException("nishta", "NISHTA:gone", null)
      val v = ReactFindViewUtil.findView(a.window.decorView, view) ?: throw CodedException("nishta", "NISHTA:gone", null)
      safely { Print.make(c, v, pdf, cuts, name).path }
    }.runOnQueue(Queues.MAIN)
    AsyncFunction("sendOut") { path: String, mime: String ->
      appContext.currentActivity?.startActivity(Books.send(c, File(path), mime))
      Unit
    }.runOnQueue(Queues.MAIN)
    AsyncFunction("saveTo") { name: String, mime: String, promise: Promise ->
      ask(promise, Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(mime).putExtra(Intent.EXTRA_TITLE, name), SAVE)
    }.runOnQueue(Queues.MAIN)
    AsyncFunction("fill") { uri: String, path: String ->
      safely {
        val f = File(path).canonicalFile
        if (!f.path.startsWith(c.cacheDir.canonicalPath + File.separator)) throw IOException("gone")
        (c.contentResolver.openOutputStream(Uri.parse(uri), "wt") ?: throw IOException("gone")).use { o -> f.inputStream().use { it.copyTo(o, 65536) } }
        Unit
      }
    }

    // ---------- The copy
    AsyncFunction("copyMake") { uri: String, password: String, parts: String, pages: List<String>, media: List<List<String>>, vault: Boolean ->
      safely {
        val u = Uri.parse(uri)
        try { CopyFile.make(c, u, password, parts, pages, media.map { it[0] to it[1] }, vault) } catch (e: Exception) {
          // Half a copy is worse than none
          try { android.provider.DocumentsContract.deleteDocument(c.contentResolver, u) } catch (x: Exception) { }
          throw e
        }
      }
    }
    AsyncFunction("copyOpen") { uri: String, password: String -> safely { CopyFile.open(c, Uri.parse(uri), password) } }
    AsyncFunction("copyPage") { name: String -> safely { CopyFile.page(c, name) } }
    AsyncFunction("copyApply") { what: List<String>, vault: Boolean -> safely { CopyFile.apply(c, what, vault) } }
    Function("copyDrop") { CopyFile.drop(c) }
  }
}
