package com.nishta.nudge

import java.io.DataInputStream
import java.io.DataOutputStream
import java.io.IOException
import java.io.InputStream
import java.io.OutputStream
import java.nio.ByteBuffer
import java.security.SecureRandom
import javax.crypto.Cipher
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.PBEKeySpec
import javax.crypto.spec.SecretKeySpec

/**
 * Big files, encrypted in pieces of 256 KB, so a long video never has to fit in memory. Every piece is checked when it
 * is read, and the last one is marked: a file that was changed, cut short or put in another order does not open.
 */
object Seal {
  const val PIECE = 256 * 1024
  private fun cipher(mode: Int, key: ByteArray, head: ByteArray, n: Int, last: Boolean): Cipher {
    val iv = ByteBuffer.allocate(12).put(head).putInt(n).array()
    return Cipher.getInstance("AES/GCM/NoPadding").apply {
      init(mode, SecretKeySpec(key, "AES"), GCMParameterSpec(128, iv))
      updateAAD(byteArrayOf(if (last) 1 else 0))
    }
  }

  class Out(o: OutputStream, private val key: ByteArray) : OutputStream() {
    private val out = DataOutputStream(o)
    private val head = ByteArray(8).also { SecureRandom().nextBytes(it) }
    private val buf = ByteArray(PIECE)
    private var at = 0
    private var n = 0
    private var done = false
    init { out.write(head) }
    override fun write(b: Int) = write(byteArrayOf(b.toByte()), 0, 1)
    override fun write(b: ByteArray, off: Int, len: Int) {
      var i = off
      var left = len
      while (left > 0) {
        if (at == PIECE) piece(false)
        val k = minOf(left, PIECE - at)
        System.arraycopy(b, i, buf, at, k)
        at += k; i += k; left -= k
      }
    }
    private fun piece(last: Boolean) {
      val x = cipher(Cipher.ENCRYPT_MODE, key, head, n++, last).doFinal(buf, 0, at)
      out.writeByte(if (last) 1 else 0)
      out.writeInt(x.size)
      out.write(x)
      at = 0
    }
    override fun close() {
      if (!done) { done = true; piece(true); out.flush() }
      out.close()
    }
  }

  class In(i: InputStream, private val key: ByteArray) : InputStream() {
    private val inp = DataInputStream(i)
    private val head = ByteArray(8).also { inp.readFully(it) }
    private var buf = ByteArray(0)
    private var at = 0
    private var n = 0
    private var end = false
    private fun more(): Boolean {
      if (end) return false
      val last = inp.readByte().toInt() == 1
      val size = inp.readInt()
      if (size < 16 || size > PIECE + 16) throw IOException("not a Nishta file")
      val x = ByteArray(size).also { inp.readFully(it) }
      buf = try { cipher(Cipher.DECRYPT_MODE, key, head, n++, last).doFinal(x) } catch (e: Exception) { throw IOException("wrong key or a damaged file") }
      at = 0
      end = last
      return true
    }
    override fun read(): Int { val b = ByteArray(1); return if (read(b, 0, 1) < 0) -1 else b[0].toInt() and 255 }
    override fun read(b: ByteArray, off: Int, len: Int): Int {
      if (len == 0) return 0
      while (at == buf.size) if (!more()) return -1
      val k = minOf(len, buf.size - at)
      System.arraycopy(buf, at, b, off, k)
      at += k
      return k
    }
    override fun close() = inp.close()
  }

  fun fromPassword(password: String, salt: ByteArray, rounds: Int): ByteArray =
    SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(PBEKeySpec(password.toCharArray(), salt, rounds, 256)).encoded
}
