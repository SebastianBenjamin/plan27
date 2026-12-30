package com.nishta.nudge

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.ColorMatrix
import android.graphics.ColorMatrixColorFilter
import android.graphics.Matrix
import android.graphics.Paint
import kotlin.math.hypot

/** A photo of a bill or a letter, cut out and straightened. Works on the phone, without internet. */
object Paper {
  /** The four corners (from top left, clockwise) as parts of the width and height. The paper is the largest bright area. */
  fun corners(b: Bitmap): DoubleArray {
    val s = 200f / maxOf(b.width, b.height)
    val w = maxOf(8, (b.width * s).toInt())
    val h = maxOf(8, (b.height * s).toInt())
    val small = Bitmap.createScaledBitmap(b, w, h, true)
    val p = IntArray(w * h).also { small.getPixels(it, 0, w, 0, 0, w, h) }
    val g = IntArray(p.size) { val x = p[it]; ((x shr 16 and 255) * 3 + (x shr 8 and 255) * 6 + (x and 255)) / 10 }
    // The brightness that parts light from dark best (Otsu)
    val hist = IntArray(256); g.forEach { hist[it]++ }
    var sum = 0.0; hist.forEachIndexed { i, n -> sum += i.toDouble() * n }
    var back = 0; var sumB = 0.0; var best = -1.0; var cut = 128
    for (i in 0..255) {
      back += hist[i]
      if (back == 0) continue
      val front = g.size - back
      if (front == 0) break
      sumB += i.toDouble() * hist[i]
      val d = sumB / back - (sum - sumB) / front
      val v = back.toDouble() * front * d * d
      if (v > best) { best = v; cut = i }
    }
    val seen = BooleanArray(g.size)
    var most: List<Int> = emptyList()
    for (i in g.indices) {
      if (seen[i] || g[i] <= cut) continue
      val area = ArrayList<Int>()
      val todo = ArrayDeque<Int>().apply { add(i) }
      seen[i] = true
      while (todo.isNotEmpty()) {
        val k = todo.removeLast()
        area.add(k)
        val x = k % w
        for (n in intArrayOf(if (x > 0) k - 1 else -1, if (x < w - 1) k + 1 else -1, k - w, k + w))
          if (n >= 0 && n < g.size && !seen[n] && g[n] > cut) { seen[n] = true; todo.add(n) }
      }
      if (area.size > most.size) most = area
    }
    val whole = doubleArrayOf(.04, .04, .96, .04, .96, .96, .04, .96)
    if (most.size < g.size * 0.08) return whole
    fun far(f: (Int, Int) -> Int): Int = most.maxByOrNull { f(it % w, it / w) }!!
    val l = listOf(far { x, y -> -x - y }, far { x, y -> x - y }, far { x, y -> x + y }, far { x, y -> y - x })
    val out = l.flatMap { listOf((it % w + .5) / w, (it / w + .5) / h) }.toDoubleArray()
    // Four corners that hardly hold an area are not a sheet
    var a = 0.0
    for (i in 0..3) { val j = (i + 1) % 4; a += out[i * 2] * out[j * 2 + 1] - out[j * 2] * out[i * 2 + 1] }
    return if (a / 2 < 0.06) whole else out
  }

  fun straight(b: Bitmap, q: DoubleArray): Bitmap {
    val p = FloatArray(8) { (q[it] * if (it % 2 == 0) b.width else b.height).toFloat() }
    fun side(i: Int, j: Int) = hypot(p[i * 2] - p[j * 2], p[i * 2 + 1] - p[j * 2 + 1])
    var w = maxOf(side(0, 1), side(3, 2)).coerceAtLeast(40f)
    var h = maxOf(side(0, 3), side(1, 2)).coerceAtLeast(40f)
    val s = minOf(1f, 2048f / maxOf(w, h))
    w *= s; h *= s
    val m = Matrix()
    if (!m.setPolyToPoly(p, 0, floatArrayOf(0f, 0f, w, 0f, w, h, 0f, h), 0, 4)) return b
    val out = Bitmap.createBitmap(w.toInt(), h.toInt(), Bitmap.Config.ARGB_8888)
    Canvas(out).apply { drawColor(-1); drawBitmap(b, m, Paint(Paint.FILTER_BITMAP_FLAG or Paint.ANTI_ALIAS_FLAG)) }
    return out
  }

  fun look(b: Bitmap, look: String): Bitmap = when (look) {
    "colour" -> Bitmap.createBitmap(b.width, b.height, Bitmap.Config.ARGB_8888).also {
      val k = 1.28f; val t = -14f
      val m = ColorMatrix(floatArrayOf(k, 0f, 0f, 0f, t, 0f, k, 0f, 0f, t, 0f, 0f, k, 0f, t, 0f, 0f, 0f, 1f, 0f))
      m.preConcat(ColorMatrix().apply { setSaturation(1.15f) })
      Canvas(it).drawBitmap(b, 0f, 0f, Paint().apply { colorFilter = ColorMatrixColorFilter(m) })
    }
    "text" -> clear(b)
    else -> b
  }

  /** Every point is compared with the paper around it, so shadows go away and the ink stays. */
  private fun clear(b: Bitmap): Bitmap {
    val w = b.width; val h = b.height
    val p = IntArray(w * h).also { b.getPixels(it, 0, w, 0, 0, w, h) }
    val g = IntArray(p.size) { val x = p[it]; ((x shr 16 and 255) * 3 + (x shr 8 and 255) * 6 + (x and 255)) / 10 }
    val sum = LongArray((w + 1) * (h + 1))
    for (y in 0 until h) { var r = 0L; for (x in 0 until w) { r += g[y * w + x]; sum[(y + 1) * (w + 1) + x + 1] = sum[y * (w + 1) + x + 1] + r } }
    val k = maxOf(8, maxOf(w, h) / 40)
    for (y in 0 until h) {
      val y0 = maxOf(0, y - k); val y1 = minOf(h, y + k + 1)
      for (x in 0 until w) {
        val x0 = maxOf(0, x - k); val x1 = minOf(w, x + k + 1)
        val mean = (sum[y1 * (w + 1) + x1] - sum[y0 * (w + 1) + x1] - sum[y1 * (w + 1) + x0] + sum[y0 * (w + 1) + x0]).toDouble() / ((y1 - y0) * (x1 - x0))
        // From 72% of the brightness around it (ink) to 92% (paper), with soft edges
        val v = (((g[y * w + x] / maxOf(1.0, mean)) - 0.72) / 0.20 * 255).toInt().coerceIn(0, 255)
        p[y * w + x] = (255 shl 24) or (v shl 16) or (v shl 8) or v
      }
    }
    return Bitmap.createBitmap(p, w, h, Bitmap.Config.ARGB_8888)
  }
}
