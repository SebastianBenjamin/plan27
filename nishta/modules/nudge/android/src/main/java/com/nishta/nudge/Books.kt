package com.nishta.nudge

import android.content.Context
import android.content.Intent
import android.database.Cursor
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Matrix
import android.media.ExifInterface
import android.media.MediaMetadataRetriever
import android.net.Uri
import android.provider.OpenableColumns
import android.webkit.MimeTypeMap
import androidx.core.content.FileProvider
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.io.IOException
import java.io.InputStream
import java.io.OutputStream

/** Hands a single file to another app, only when the person asks for it. */
class NishtaFiles : FileProvider()

/**
 * The pages and what is on them. Open notes keep their media in "media/open". The journal and locked notes have a
 * folder each, and everything in it, like the pages themselves ("box"), is encrypted with the key of the vault.
 */
object Books {
  const val OPEN = "open"
  private const val LONGEST = 2048
  private fun root(c: Context) = File(c.filesDir, "nishta")
  fun boxes(c: Context) = File(root(c), "box").apply { mkdirs() }
  fun media(c: Context, owner: String) = File(File(root(c), "media"), safe(owner)).apply { mkdirs() }
  fun owners(c: Context): List<String> = File(root(c), "media").list()?.toList() ?: emptyList()
  /** What is shown right now. Emptied when the journal is locked and when the app starts. */
  fun shown(c: Context) = File(c.cacheDir, "shown").apply { mkdirs() }
  /** What comes from the camera, and what goes to other apps. Emptied when the app starts. */
  fun passing(c: Context) = File(c.cacheDir, "passing").apply { mkdirs() }
  fun safe(s: String): String { require(s.matches(Regex("[A-Za-z0-9_.-]{1,80}")) && !s.startsWith(".")) { "bad name" }; return s }
  fun key(): ByteArray = Vault.secret() ?: throw IOException("locked")

  // ---------- Pages
  fun read(c: Context, name: String): String? {
    val f = File(boxes(c), safe(name))
    if (!f.exists()) return null
    return Seal.In(FileInputStream(f).buffered(), key()).use { it.readBytes().toString(Charsets.UTF_8) }
  }
  /** Written next to the old one first, so a phone that dies halfway keeps the old page. */
  fun write(c: Context, name: String, text: String) = into(File(boxes(c), safe(name))) { o ->
    Seal.Out(o, key()).use { it.write(text.toByteArray()) }
  }
  fun into(f: File, fill: (OutputStream) -> Unit) {
    val t = File(f.parentFile, f.name + ".tmp")
    try {
      val o = FileOutputStream(t)
      o.use { fill(object : java.io.FilterOutputStream(it) {
        override fun write(b: ByteArray, off: Int, len: Int) = o.write(b, off, len)
        override fun close() { flush(); o.fd.sync() }
      }) }
      if (!t.renameTo(f)) { f.delete(); if (!t.renameTo(f)) throw IOException("could not save") }
    } finally { t.delete() }
  }

  // ---------- Media
  fun file(c: Context, owner: String, id: String) = File(media(c, owner), safe(id))
  fun source(c: Context, owner: String, id: String): InputStream {
    val i = FileInputStream(file(c, owner, id)).buffered()
    return if (owner == OPEN) i else Seal.In(i, key())
  }
  fun keep(c: Context, owner: String, id: String, fill: (OutputStream) -> Unit) = into(file(c, owner, id)) { o ->
    if (owner == OPEN) fill(o) else Seal.Out(o, key()).use(fill)
  }
  fun ending(name: String, mime: String): String {
    val e = name.substringAfterLast('.', "").lowercase()
    return if (e.matches(Regex("[a-z0-9]{1,8}"))) e else MimeTypeMap.getSingleton().getExtensionFromMimeType(mime) ?: "bin"
  }
  /** The path of a file that can be shown. A locked one is opened into the cache first. */
  fun show(c: Context, owner: String, id: String, end: String): String {
    val f = file(c, owner, id)
    if (!f.exists()) throw IOException("gone")
    if (owner == OPEN && end.isEmpty()) return f.path
    val t = File(shown(c), safe("$owner-$id") + if (end.isEmpty()) "" else "." + safe(end))
    if (!t.exists()) into(t) { o -> source(c, owner, id).use { it.copyTo(o, 65536) } }
    return t.path
  }

  fun about(c: Context, u: Uri): JSONObject {
    var name = u.lastPathSegment ?: "File"
    var size = -1L
    if (u.scheme == "file") { val f = File(u.path!!); name = f.name; size = f.length() }
    else try {
      c.contentResolver.query(u, null, null, null, null)?.use { q: Cursor ->
        if (q.moveToFirst()) {
          q.getColumnIndex(OpenableColumns.DISPLAY_NAME).takeIf { it >= 0 }?.let { k -> q.getString(k)?.let { name = it } }
          q.getColumnIndex(OpenableColumns.SIZE).takeIf { it >= 0 && !q.isNull(it) }?.let { size = q.getLong(it) }
        }
      }
    } catch (e: Exception) { }
    val mime = (if (u.scheme == "file") null else c.contentResolver.getType(u))
      ?: MimeTypeMap.getSingleton().getMimeTypeFromExtension(name.substringAfterLast('.', "").lowercase()) ?: "application/octet-stream"
    return JSONObject().put("uri", u.toString()).put("name", name).put("size", size).put("mime", mime)
  }
  fun open(c: Context, u: Uri): InputStream =
    (if (u.scheme == "file") {
      val f = File(u.path!!).canonicalFile
      // Only what this app put in its own cache, never a path that came from somewhere else
      if (!f.path.startsWith(c.cacheDir.canonicalPath + File.separator)) throw IOException("not allowed")
      FileInputStream(f)
    } else c.contentResolver.openInputStream(u)) ?: throw IOException("could not be read")

  /** A photo the right way up and not larger than needed. */
  fun photo(c: Context, u: Uri, longest: Int = LONGEST): Bitmap {
    val o = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    open(c, u).use { BitmapFactory.decodeStream(it, null, o) }
    if (o.outWidth <= 0) throw IOException("not a picture")
    var k = 1
    while (maxOf(o.outWidth, o.outHeight) / (k * 2) >= longest) k *= 2
    val b = open(c, u).use { BitmapFactory.decodeStream(it, null, BitmapFactory.Options().apply { inSampleSize = k }) } ?: throw IOException("not a picture")
    val turn = try {
      open(c, u).use {
        when (ExifInterface(it).getAttributeInt(ExifInterface.TAG_ORIENTATION, 1)) { 3 -> 180f; 6 -> 90f; 8 -> 270f; else -> 0f }
      }
    } catch (e: Exception) { 0f }
    val s = minOf(1f, longest.toFloat() / maxOf(b.width, b.height))
    if (s == 1f && turn == 0f) return b
    return Bitmap.createBitmap(b, 0, 0, b.width, b.height, Matrix().apply { postScale(s, s); postRotate(turn) }, true)
  }

  fun jpeg(b: Bitmap, q: Int = 86): ByteArray {
    // Something see-through gets white behind it, not black
    val flat = if (b.hasAlpha()) Bitmap.createBitmap(b.width, b.height, Bitmap.Config.ARGB_8888).also {
      android.graphics.Canvas(it).apply { drawColor(-1); drawBitmap(b, 0f, 0f, null) }
    } else b
    return ByteArrayOutputStream().also { flat.compress(Bitmap.CompressFormat.JPEG, q, it) }.toByteArray()
  }

  /** Copies something into Nishta. Photos are made smaller, a video also gets a still picture (id + "p"). */
  fun add(c: Context, u: Uri, owner: String, id: String): JSONObject {
    val a = about(c, u)
    val mime = a.getString("mime")
    a.put("id", id)
    a.remove("uri")
    if (mime.startsWith("image/") && mime != "image/svg+xml") {
      val b = try { photo(c, u) } catch (e: IOException) { null }
      if (b != null) {
        val j = jpeg(b)
        keep(c, owner, id) { it.write(j) }
        return a.put("mime", "image/jpeg").put("size", j.size).put("w", b.width).put("h", b.height)
          .put("name", a.getString("name").substringBeforeLast('.') + ".jpg")
      }
    }
    val need = a.getLong("size")
    if (need > 0 && need + 50_000_000L > c.filesDir.usableSpace) throw IOException("full")
    var n = 0L
    keep(c, owner, id) { o ->
      open(c, u).use { i ->
        val buf = ByteArray(65536)
        while (true) { val k = i.read(buf); if (k < 0) break; o.write(buf, 0, k); n += k }
      }
    }
    a.put("size", n)
    if (mime.startsWith("video/") || mime.startsWith("audio/")) facts(c, u, a, owner, id, mime.startsWith("video/"))
    return a
  }

  private fun facts(c: Context, u: Uri, a: JSONObject, owner: String, id: String, video: Boolean) {
    val m = MediaMetadataRetriever()
    try {
      if (u.scheme == "file") m.setDataSource(u.path) else m.setDataSource(c, u)
      m.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)?.toLongOrNull()?.let { a.put("secs", it / 1000.0) }
      if (!video) return
      val f = m.getFrameAtTime(0) ?: return
      val s = minOf(1f, 1080f / maxOf(f.width, f.height))
      val b = Bitmap.createScaledBitmap(f, maxOf(1, (f.width * s).toInt()), maxOf(1, (f.height * s).toInt()), true)
      keep(c, owner, id + "p") { it.write(jpeg(b, 80)) }
      a.put("w", b.width).put("h", b.height)
    } catch (e: Exception) {
      // It is still kept; only the picture or the length is missing
    } finally { try { m.release() } catch (e: Exception) { } }
  }

  /** Locking or opening a note moves its media. The old ones go only after all new ones are there. */
  fun move(c: Context, ids: List<String>, from: String, to: String) {
    if (from == to) return
    val all = ids.flatMap { listOf(it, it + "p") }.filter { file(c, from, it).exists() }
    all.forEach { id -> keep(c, to, id) { o -> source(c, from, id).use { it.copyTo(o, 65536) } } }
    all.forEach { file(c, from, it).delete() }
  }
  fun sweep(c: Context, owner: String, keep: Set<String>) {
    media(c, owner).listFiles()?.forEach { if (it.name !in keep && it.name.removeSuffix("p") !in keep) it.delete() }
    if (owner != OPEN && keep.isEmpty()) media(c, owner).deleteRecursively()
  }
  fun empty(d: File) { d.listFiles()?.forEach { it.deleteRecursively() } }
  /** all: everything. Else what the vault locks; the media of open notes stays. */
  fun erase(c: Context, all: Boolean) {
    if (all) root(c).deleteRecursively()
    else { boxes(c).deleteRecursively(); owners(c).forEach { if (it != OPEN) media(c, it).deleteRecursively() } }
    empty(shown(c)); empty(passing(c))
  }
  /** What the camera or the microphone left in the cache is not needed once it is kept. */
  fun used(c: Context, u: Uri) {
    if (u.scheme != "file") return
    val f = File(u.path!!).canonicalFile
    if (f.path.startsWith(passing(c).canonicalPath + File.separator) || f.path.startsWith(shown(c).canonicalPath + File.separator)) f.delete()
  }

  // ---------- To other apps
  fun uri(c: Context, f: File): Uri = FileProvider.getUriForFile(c, c.packageName + ".nishta.files", f)
  /** A file with its own name, ready for another app. */
  fun pass(c: Context, name: String, locked: Boolean = false): File {
    // A locked one goes away again when its page closes
    val d = File(if (locked) shown(c) else passing(c), System.nanoTime().toString(36)).apply { mkdirs() }
    return File(d, name.replace(Regex("[\\\\/:*?\"<>|\\p{Cntrl}]"), " ").trim().trimStart('.').takeLast(100).ifEmpty { "file" })
  }
  fun view(c: Context, f: File, mime: String) = Intent(Intent.ACTION_VIEW).setDataAndType(uri(c, f), mime)
    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
  fun send(c: Context, f: File, mime: String): Intent {
    val i = Intent(Intent.ACTION_SEND).setType(mime).putExtra(Intent.EXTRA_STREAM, uri(c, f)).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
    i.clipData = android.content.ClipData.newRawUri("", uri(c, f))
    return Intent.createChooser(i, null).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
  }
}
