package com.nishta.nudge

import android.content.Context
import android.net.Uri
import org.json.JSONObject
import java.io.DataInputStream
import java.io.File
import java.io.FileOutputStream
import java.io.IOException
import java.security.SecureRandom
import java.util.zip.ZipEntry
import java.util.zip.ZipInputStream
import java.util.zip.ZipOutputStream

/**
 * "Keep a copy": one file with everything the person chose, locked with a password of its own. It is made for a new
 * phone, so nothing in it depends on this one. Inside: parts.json, box/<page>, media/<owner>/<id>, vault.json.
 */
object CopyFile {
  private val MARK = "NISHTA1\n".toByteArray()
  private const val ROUNDS = 310_000
  private fun stage(c: Context) = File(c.cacheDir, "copy")

  fun make(c: Context, to: Uri, password: String, parts: String, pages: List<String>, media: List<Pair<String, String>>, vault: Boolean) {
    val salt = ByteArray(16).also { SecureRandom().nextBytes(it) }
    val key = Seal.fromPassword(password, salt, ROUNDS)
    val o = c.contentResolver.openOutputStream(to, "wt") ?: throw IOException("could not be written")
    o.use { raw ->
      raw.write(MARK)
      raw.write(salt)
      ZipOutputStream(Seal.Out(raw.buffered(), key)).use { z ->
        // Photos and videos are already small for what they are
        z.setLevel(1)
        fun put(name: String, fill: (ZipOutputStream) -> Unit) { z.putNextEntry(ZipEntry(name)); fill(z); z.closeEntry() }
        put("parts.json") { it.write(parts.toByteArray()) }
        pages.forEach { p -> Books.read(c, p)?.let { t -> put("box/$p") { it.write(t.toByteArray()) } } }
        if (vault) put("vault.json") { it.write((Vault.read(c) ?: throw IOException("locked")).toByteArray()) }
        media.forEach { (owner, id) ->
          for (x in listOf(id, id + "p")) if (Books.file(c, owner, x).exists())
            put("media/$owner/$x") { e -> Books.source(c, owner, x).use { it.copyTo(e, 65536) } }
        }
      }
    }
  }

  /** Reads the whole file into a place of its own first. Nothing of the app changes yet. Gives back parts.json. */
  fun open(c: Context, from: Uri, password: String): String {
    drop(c)
    val s = stage(c).apply { mkdirs() }
    try {
      c.contentResolver.openInputStream(from)?.buffered()?.use { raw ->
        val d = DataInputStream(raw)
        val mark = ByteArray(MARK.size)
        try { d.readFully(mark) } catch (e: Exception) { throw IOException("kind") }
        if (!mark.contentEquals(MARK)) throw IOException("kind")
        val salt = ByteArray(16).also { d.readFully(it) }
        val inside = Seal.In(d, Seal.fromPassword(password, salt, ROUNDS))
        // The first piece says whether the password is right
        val first = try { java.io.PushbackInputStream(inside, 1).also { p -> val b = p.read(); if (b < 0) throw IOException("password"); p.unread(b) } }
          catch (e: IOException) { throw IOException("password") }
        val z = ZipInputStream(first)
        while (true) {
          val e = z.nextEntry ?: break
          if (!e.name.matches(Regex("(parts\\.json|vault\\.json|box/[A-Za-z0-9_-]{1,80}|media/[A-Za-z0-9_-]{1,80}/[A-Za-z0-9_-]{1,80})"))) throw IOException("kind")
          if (c.cacheDir.usableSpace < 30_000_000L) throw IOException("full")
          val f = File(s, e.name).apply { parentFile!!.mkdirs() }
          // Kept unreadable while it waits, with a key that only this start of the app knows
          Seal.Out(FileOutputStream(f), once).use { z.copyTo(it, 65536) }
        }
        // To the very end, so a file that was cut short is noticed
        val rest = ByteArray(8192)
        while (first.read(rest) >= 0) { }
      } ?: throw IOException("could not be read")
      val p = File(s, "parts.json")
      if (!p.exists()) throw IOException("kind")
      return text(p)
    } catch (e: Exception) { drop(c); throw e }
  }
  private val once by lazy { ByteArray(32).also { SecureRandom().nextBytes(it) } }
  private fun text(f: File) = Seal.In(f.inputStream().buffered(), once).use { it.readBytes().toString(Charsets.UTF_8) }

  /** Puts pages, media and passwords in place. what: how their names begin. Locked things need the vault of this phone to be open. */
  fun apply(c: Context, what: List<String>, vault: Boolean): String {
    fun mine(n: String) = what.any { n.startsWith(it) }
    val s = stage(c)
    val pages = File(s, "box").listFiles()?.filter { mine(it.name) } ?: emptyList()
    // Nothing is touched when it cannot be finished: enough room, and an open vault for what is locked
    val need = s.walkTopDown().filter { it.isFile }.sumOf { it.length() }
    if (need + 20_000_000L > c.filesDir.usableSpace) throw IOException("full")
    if (vault || pages.isNotEmpty()) Books.key()
    var n = 0
    File(s, "media").listFiles()?.forEach { o ->
      if (mine(o.name)) o.listFiles()?.forEach { f ->
        Books.keep(c, o.name, f.name) { out -> Seal.In(f.inputStream().buffered(), once).use { it.copyTo(out, 65536) } }
        n++
      }
    }
    pages.forEach { Books.write(c, it.name, text(it)) }
    val v = File(s, "vault.json")
    if (vault && v.exists() && !Vault.write(c, text(v))) throw IOException("locked")
    return JSONObject().put("pages", pages.size).put("media", n).toString()
  }
  fun page(c: Context, name: String): String? = File(stage(c), "box/" + Books.safe(name)).takeIf { it.exists() }?.let { text(it) }
  fun drop(c: Context) { stage(c).deleteRecursively() }
}
