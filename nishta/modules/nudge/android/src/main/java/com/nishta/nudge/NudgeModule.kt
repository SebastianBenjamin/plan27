package com.nishta.nudge

import android.app.AlarmManager
import android.app.NotificationManager
import android.content.ClipData
import android.content.ClipDescription
import android.content.ClipboardManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.PersistableBundle
import android.provider.Settings
import android.view.WindowManager
import androidx.biometric.BiometricManager
import androidx.biometric.BiometricPrompt
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.fragment.app.FragmentActivity
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

private const val PICK = 7423

class NudgeModule : Module() {
  private var picking: Promise? = null
  private val c: Context
    get() = appContext.reactContext?.applicationContext ?: throw Exceptions.ReactContextLost()

  private fun strong() = BiometricManager.from(c).canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_STRONG) == BiometricManager.BIOMETRIC_SUCCESS

  private fun go(i: Intent) = c.startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))

  override fun definition() = ModuleDefinition {
    Name("NishtaNudge")

    // ---------- Reminders
    Function("setAll") { json: String, live: List<String> -> Nudges.replace(c, json, live.toSet()) }
    Function("take") { Nudges.take(c) }
    Function("tryOut") { full: Boolean, sound: String -> Nudges.tryOut(c, full, sound) }
    Function("allowed") {
      val m = c.getSystemService(Context.ALARM_SERVICE) as AlarmManager
      val n = c.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
      mapOf(
        "notes" to NotificationManagerCompat.from(c).areNotificationsEnabled(),
        "exact" to (Build.VERSION.SDK_INT < 31 || m.canScheduleExactAlarms()),
        "full" to (Build.VERSION.SDK_INT < 34 || n.canUseFullScreenIntent())
      )
    }
    Function("settings") { what: String ->
      val app = Uri.parse("package:" + c.packageName)
      when {
        what == "full" && Build.VERSION.SDK_INT >= 34 -> go(Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, app))
        what == "exact" && Build.VERSION.SDK_INT >= 31 -> go(Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, app))
        Build.VERSION.SDK_INT >= 26 -> go(Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, c.packageName))
        else -> go(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, app))
      }
    }

    // ---------- App icon
    Function("setIcon") { name: String ->
      val p = c.packageManager
      val all = listOf("Tally", "Steps")
      if (all.contains(name)) {
        // The new one comes on before the old one goes, so the app is never without an icon.
        (listOf(name) + all.filter { it != name }).forEach {
          p.setComponentEnabledSetting(
            ComponentName(c.packageName, c.packageName + ".Icon" + it),
            if (it == name) PackageManager.COMPONENT_ENABLED_STATE_ENABLED else PackageManager.COMPONENT_ENABLED_STATE_DISABLED,
            PackageManager.DONT_KILL_APP
          )
        }
      }
    }

    // ---------- Passwords
    Function("vaultState") { Vault.state(c) }
    Function("vaultOpen") { limit: Double -> Vault.open(limit.toLong()) }
    Function("vaultTouch") { Vault.touch() }
    Function("vaultLock") { Vault.lock() }
    Function("vaultRead") { Vault.read(c) }
    Function("vaultWrite") { json: String -> Vault.write(c, json) }
    Function("vaultErase") { Vault.erase(c) }
    Function("fingerReady") { strong() }
    Function("fingerOff") { Vault.dropFinger(c) }
    AsyncFunction("vaultCreate") { pin: String, question: String, answer: String -> Vault.create(c, pin, question, answer) }
    AsyncFunction("vaultPin") { pin: String -> Vault.openPin(c, pin) }
    AsyncFunction("vaultAnswer") { answer: String -> Vault.openAnswer(c, answer) }
    AsyncFunction("vaultNewPin") { pin: String -> Vault.newPin(c, pin) }
    AsyncFunction("vaultNewQuestion") { question: String, answer: String -> Vault.newQuestion(c, question, answer) }
    AsyncFunction("finger") { save: Boolean, title: String, promise: Promise ->
      val a = appContext.currentActivity as? FragmentActivity
      val x = if (a != null && strong()) Vault.fingerCipher(c, save) else null
      if (a == null || x == null) {
        promise.resolve(false)
      } else {
        val done = object : BiometricPrompt.AuthenticationCallback() {
          override fun onAuthenticationSucceeded(r: BiometricPrompt.AuthenticationResult) {
            promise.resolve(r.cryptoObject?.cipher?.let { Vault.fingerDone(c, it, save) } ?: false)
          }
          override fun onAuthenticationError(code: Int, text: CharSequence) {
            promise.resolve(false)
          }
        }
        BiometricPrompt(a, ContextCompat.getMainExecutor(c), done).authenticate(
          BiometricPrompt.PromptInfo.Builder().setTitle(title).setNegativeButtonText("Use PIN")
            .setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_STRONG).build(),
          BiometricPrompt.CryptoObject(x)
        )
      }
    }.runOnQueue(Queues.MAIN)

    // ---------- Text from other apps
    Function("pasteText") {
      val m = c.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
      m.primaryClip?.takeIf { it.itemCount > 0 }?.getItemAt(0)?.coerceToText(c)?.toString()?.take(200_000)
    }
    Function("copyText") { text: String ->
      (c.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager).setPrimaryClip(ClipData.newPlainText("Nishta", text))
    }
    Function("takeShared") { ShareActivity.take(c) }
    // Android's own file picker. Only the chosen file is read, so no permission is needed.
    AsyncFunction("pickText") { promise: Promise ->
      val a = appContext.currentActivity
      if (a == null || picking != null) {
        promise.resolve("")
      } else {
        picking = promise
        try {
          a.startActivityForResult(Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"), PICK)
        } catch (e: Exception) {
          picking = null
          promise.resolve("")
        }
      }
    }.runOnQueue(Queues.MAIN)
    OnActivityResult { _, r ->
      if (r.requestCode == PICK) {
        val p = picking
        picking = null
        val file = r.data?.data
        p?.resolve(if (file == null) "" else try {
          ShareActivity.readFile(c, file) ?: ""
        } catch (e: Exception) {
          ""
        })
      }
    }

    // A copied password is marked as secret, so the keyboard does not show it.
    Function("copySecret") { text: String ->
      val clip = ClipData.newPlainText("", text)
      if (Build.VERSION.SDK_INT >= 24) {
        clip.description.extras = PersistableBundle().apply {
          putBoolean(if (Build.VERSION.SDK_INT >= 33) ClipDescription.EXTRA_IS_SENSITIVE else "android.content.extra.IS_SENSITIVE", true)
        }
      }
      (c.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager).setPrimaryClip(clip)
    }
    // While passwords are on the screen, no screenshots and nothing in the list of recent apps.
    AsyncFunction("private") { on: Boolean ->
      appContext.currentActivity?.window?.let {
        if (on) it.addFlags(WindowManager.LayoutParams.FLAG_SECURE) else it.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
      }
      Unit
    }.runOnQueue(Queues.MAIN)
  }
}
