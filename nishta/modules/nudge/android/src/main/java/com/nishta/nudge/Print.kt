package com.nishta.nudge

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.pdf.PdfDocument
import android.view.View
import java.io.File
import java.io.FileOutputStream

/** A page as a picture or as a PDF, from what is drawn on the screen. */
object Print {
  /** cuts: where the sheets may end, as parts of the height, so no line of text is cut in two. */
  fun make(c: Context, v: View, pdf: Boolean, cuts: List<Double>, name: String): File {
    if (v.width <= 0 || v.height <= 0) throw IllegalStateException("nothing to print")
    val f = Books.pass(c, name + if (pdf) ".pdf" else ".png")
    if (!pdf) {
      // Very long pages get a little smaller, so the picture fits in memory
      val s = minOf(1f, 12000f / v.height)
      val b = Bitmap.createBitmap((v.width * s).toInt(), (v.height * s).toInt(), Bitmap.Config.ARGB_8888)
      Canvas(b).apply { drawColor(Color.WHITE); scale(s, s); v.draw(this) }
      FileOutputStream(f).use { b.compress(Bitmap.CompressFormat.PNG, 100, it) }
      b.recycle()
      return f
    }
    val w = 595; val h = 842; val edge = 28
    val s = (w - 2f * edge) / v.width
    val room = (h - 2 * edge) / s
    val ends = (cuts.map { (it * v.height).toFloat() } + v.height.toFloat()).filter { it > 0f && it <= v.height }.sorted()
    val doc = PdfDocument()
    var from = 0f
    var n = 1
    while (from < v.height - 1 && n <= 200) {
      // The last place to end that still fits; something longer than a sheet is cut where the sheet ends
      val to = ends.lastOrNull { it > from + 1 && it <= from + room } ?: minOf(v.height.toFloat(), from + room)
      val p = doc.startPage(PdfDocument.PageInfo.Builder(w, h, n++).create())
      p.canvas.apply {
        translate(edge.toFloat(), edge.toFloat())
        scale(s, s)
        clipRect(0f, 0f, v.width.toFloat(), to - from)
        translate(0f, -from)
        v.draw(this)
      }
      doc.finishPage(p)
      from = to
    }
    FileOutputStream(f).use { doc.writeTo(it) }
    doc.close()
    return f
  }
}
