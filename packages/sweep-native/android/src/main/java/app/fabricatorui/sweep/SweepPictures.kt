package app.fabricatorui.sweep

import android.graphics.Bitmap
import java.nio.ByteBuffer
import kotlin.math.PI
import kotlin.math.atan2
import kotlin.math.sqrt

class SweepPictures(val light: Bitmap?, val glow: Bitmap?, val rim: Bitmap?)

/**
 * The light as a square picture. Its table has a row for each distance from the
 * middle and a column for each angle; a pixel is read between the four nearest.
 */
fun drawSweepTable(table: ByteArray, steps: SweepTable, size: Int): Bitmap? {
  val angles = steps.angles
  val radii = steps.radii
  if (angles <= 0 || radii <= 1 || table.size != angles * radii * 4) return null
  val pixels = ByteArray(size * size * 4)
  val below = angles * 4
  for (row in 0 until size) {
    val y = (row + 0.5f) / size * 2 - 1
    for (column in 0 until size) {
      val x = (column + 0.5f) / size * 2 - 1
      val distance = sqrt(x * x + y * y) * (radii - 1)
      val inner = distance.toInt()
      if (inner >= radii - 1) continue
      val outward = distance - inner
      val turn = atan2(y, x) / (2 * PI.toFloat())
      val place = (if (turn < 0) turn + 1 else turn) * angles
      val first = place.toInt() % angles
      val along = place - place.toInt()
      val a = (inner * angles + first) * 4
      val b = (inner * angles + (first + 1) % angles) * 4
      val pixel = (row * size + column) * 4
      for (channel in 0 until 4) {
        val near = mix(table[a + channel], table[b + channel], along)
        val far = mix(table[a + below + channel], table[b + below + channel], along)
        pixels[pixel + channel] = (near + (far - near) * outward).toInt().toByte()
      }
    }
  }
  return makeSweepPicture(pixels)
}

private fun mix(from: Byte, to: Byte, share: Float): Float {
  val start = from.toInt() and 0xff
  return start + ((to.toInt() and 0xff) - start) * share
}

/** A square of RGBA with premultiplied alpha, as a bitmap holds it. */
fun makeSweepPicture(pixels: ByteArray): Bitmap? {
  val size = sqrt(pixels.size / 4.0).toInt()
  if (size == 0) return null
  return Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888).apply {
    copyPixelsFromBuffer(ByteBuffer.wrap(pixels))
  }
}
