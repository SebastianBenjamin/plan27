package com.nishta.nudge

import android.content.Context
import android.os.SystemClock
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import org.json.JSONObject
import java.security.KeyStore
import java.security.SecureRandom
import java.text.Normalizer
import java.util.Locale
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.PBEKeySpec
import javax.crypto.spec.SecretKeySpec

/**
 * Passwords, encrypted on the phone. One random key locks them. That key is itself locked three ways: with the
 * PIN, with the answer to the person's own question, and with the fingerprint. The first two are also locked
 * with a key that never leaves the phone's secure chip, so a copied file cannot be guessed at elsewhere.
 */
object Vault {
  private const val CHIP = "nishta_vault_chip"
  private const val FINGER = "nishta_vault_finger"
  private const val ROUNDS = 210_000
  private var key: ByteArray? = null
  private var seen = 0L

  private fun prefs(c: Context) = c.getSharedPreferences("nishta_vault", Context.MODE_PRIVATE)
  private fun b64(b: ByteArray) = Base64.encodeToString(b, Base64.NO_WRAP)
  private fun raw(s: String) = Base64.decode(s, Base64.NO_WRAP)
  private fun random(n: Int) = ByteArray(n).also { SecureRandom().nextBytes(it) }
  private fun store() = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }

  private fun make(name: String, finger: Boolean): SecretKey {
    val spec = KeyGenParameterSpec.Builder(name, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
      .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setKeySize(256)
    if (finger) spec.setUserAuthenticationRequired(true)
    return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore").apply { init(spec.build()) }.generateKey()
  }

  private fun chip(): SecretKey = store().getKey(CHIP, null) as? SecretKey ?: make(CHIP, false)

  private fun lockWith(k: SecretKey, data: ByteArray): String {
    val x = Cipher.getInstance("AES/GCM/NoPadding").apply { init(Cipher.ENCRYPT_MODE, k) }
    return b64(x.iv) + "." + b64(x.doFinal(data))
  }

  private fun openWith(k: SecretKey, s: String): ByteArray? = try {
    val (iv, body) = s.split(".")
    Cipher.getInstance("AES/GCM/NoPadding").apply { init(Cipher.DECRYPT_MODE, k, GCMParameterSpec(128, raw(iv))) }.doFinal(raw(body))
  } catch (e: Exception) {
    null
  }

  private fun derive(secret: String, salt: ByteArray): SecretKey {
    val spec = PBEKeySpec(secret.toCharArray(), salt, ROUNDS, 256)
    return SecretKeySpec(SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).encoded, "AES")
  }

  /** "St. Mary's " and "st marys" are the same answer. */
  fun plain(answer: String): String =
    Normalizer.normalize(answer, Normalizer.Form.NFKC).lowercase(Locale.ROOT).replace(Regex("[\\p{Punct}\\s]+"), "")

  private fun wrap(c: Context, name: String, secret: String, k: ByteArray) {
    val salt = random(16)
    val inner = lockWith(derive(secret, salt), k)
    prefs(c).edit().putString(name, lockWith(chip(), inner.toByteArray())).putString(name + "_salt", b64(salt)).commit()
  }

  private fun unwrap(c: Context, name: String, secret: String): ByteArray? {
    val p = prefs(c)
    val outer = p.getString(name, null) ?: return null
    val salt = p.getString(name + "_salt", null) ?: return null
    val inner = openWith(chip(), outer) ?: return null
    return openWith(derive(secret, raw(salt)), String(inner))
  }

  fun made(c: Context) = prefs(c).contains("pin")
  fun question(c: Context): String = prefs(c).getString("question", "") ?: ""
  fun finger(c: Context) = prefs(c).contains("finger")

  fun create(c: Context, pin: String, question: String, answer: String) {
    check(!made(c)) { "already made" }
    val k = random(32)
    wrap(c, "pin", pin, k)
    wrap(c, "answer", plain(answer), k)
    prefs(c).edit().putString("question", question).commit()
    key = k
    touch()
    write(c, "[]")
  }

  // Wrong tries. The wait grows, and it is kept when the app is closed or the phone restarts.
  fun wait(c: Context, what: String): Long = maxOf(0L, prefs(c).getLong(what + "_until", 0) - System.currentTimeMillis())

  private fun tried(c: Context, what: String, ok: Boolean) {
    val p = prefs(c)
    if (ok) return p.edit().remove(what + "_bad").remove(what + "_until").apply()
    val n = p.getInt(what + "_bad", 0) + 1
    val free = if (what == "answer") 3 else 5
    val secs = if (n < free) 0L else minOf(3600L * 12, 30L * (1L shl minOf(12, (n - free) * (if (what == "answer") 2 else 1))))
    p.edit().putInt(what + "_bad", n).putLong(what + "_until", System.currentTimeMillis() + secs * 1000).commit()
  }

  fun openPin(c: Context, pin: String): Boolean {
    if (wait(c, "pin") > 0) return false
    val k = unwrap(c, "pin", pin)
    tried(c, "pin", k != null)
    if (k != null) { key = k; touch() }
    return k != null
  }

  fun openAnswer(c: Context, answer: String): Boolean {
    if (wait(c, "answer") > 0) return false
    val k = unwrap(c, "answer", plain(answer))
    tried(c, "answer", k != null)
    if (k != null) { key = k; touch(); prefs(c).edit().remove("pin_bad").remove("pin_until").apply() }
    return k != null
  }

  fun newPin(c: Context, pin: String) = key?.let { wrap(c, "pin", pin, it); true } ?: false
  fun newQuestion(c: Context, question: String, answer: String): Boolean {
    val k = key ?: return false
    wrap(c, "answer", plain(answer), k)
    prefs(c).edit().putString("question", question).commit()
    return true
  }

  // The fingerprint. The system hands back a cipher that works only after a good touch.
  fun fingerCipher(c: Context, save: Boolean): Cipher? = try {
    val x = Cipher.getInstance("AES/GCM/NoPadding")
    if (save) {
      store().deleteEntry(FINGER)
      x.init(Cipher.ENCRYPT_MODE, make(FINGER, true))
    } else {
      val iv = raw(prefs(c).getString("finger", "")!!.split(".")[0])
      x.init(Cipher.DECRYPT_MODE, store().getKey(FINGER, null) as SecretKey, GCMParameterSpec(128, iv))
    }
    x
  } catch (e: Exception) {
    // A fingerprint was added or removed on the phone, so the old key is gone. The PIN still works.
    if (!save) dropFinger(c)
    null
  }

  fun fingerDone(c: Context, x: Cipher, save: Boolean): Boolean = try {
    if (save) prefs(c).edit().putString("finger", b64(x.iv) + "." + b64(x.doFinal(key!!))).commit()
    else { key = x.doFinal(raw(prefs(c).getString("finger", "")!!.split(".")[1])); touch(); true }
  } catch (e: Exception) {
    false
  }

  fun dropFinger(c: Context) { prefs(c).edit().remove("finger").commit() }

  fun touch() { seen = SystemClock.elapsedRealtime() }
  fun open(limit: Long): Boolean {
    if (key != null && SystemClock.elapsedRealtime() - seen > limit) lock()
    return key != null
  }
  fun lock() { key?.fill(0); key = null }
  /** For the journal and locked notes, which are locked with the same key. Only while the vault is open. */
  fun secret(): ByteArray? = key?.copyOf()

  fun read(c: Context): String? {
    val k = key ?: return null
    return openWith(SecretKeySpec(k, "AES"), prefs(c).getString("data", "") ?: "")?.let { String(it) }
  }

  fun write(c: Context, json: String): Boolean {
    val k = key ?: return false
    return prefs(c).edit().putString("data", lockWith(SecretKeySpec(k, "AES"), json.toByteArray())).commit()
  }

  fun erase(c: Context) {
    lock()
    prefs(c).edit().clear().commit()
    try { store().deleteEntry(CHIP); store().deleteEntry(FINGER) } catch (e: Exception) { }
  }

  fun state(c: Context) = JSONObject().put("made", made(c)).put("question", question(c)).put("finger", finger(c))
    .put("waitPin", wait(c, "pin")).put("waitAnswer", wait(c, "answer")).toString()
}
