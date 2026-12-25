package app.fabricatorui.sweep

import android.animation.Animator
import android.animation.AnimatorListenerAdapter
import android.animation.ValueAnimator
import android.annotation.SuppressLint
import android.graphics.Bitmap
import android.graphics.BitmapShader
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.ComposeShader
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.PorterDuff
import android.graphics.RadialGradient
import android.graphics.RectF
import android.graphics.Shader
import android.os.SystemClock
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.view.animation.AccelerateDecelerateInterpolator
import android.view.animation.LinearInterpolator
import kotlin.math.max

/**
 * The old screen as a picture on top of the app, and the light that opens it.
 * Each frame is a handful of textures the GPU stretches: no layout, no layers
 * and nothing from JavaScript.
 */
@SuppressLint("ViewConstructor")
class SweepStage(
  private val window: ViewGroup,
  private val picture: Bitmap,
  private val ownPress: Long
) : View(window.context) {
  private val density = resources.displayMetrics.density
  private val app: View? = window.findViewById(android.R.id.content)
  private val started = SystemClock.uptimeMillis()
  private var show: SweepShow? = null
  private var animator: ValueAnimator? = null
  private var onWhole: (() -> Unit)? = null
  private var isWhole = false
  private var isOver = false

  init {
    importantForAccessibility = IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS
    // Over whatever the change puts in this window.
    translationZ = 10_000f
    outlineProvider = null
  }

  /**
   * Touches go to the new screen, and end the sweep. Those of the press that
   * started it go nowhere: they were meant for the old one.
   */
  @SuppressLint("ClickableViewAccessibility")
  override fun onTouchEvent(event: MotionEvent): Boolean {
    if (isWhole || isOver) return false
    if (SystemClock.uptimeMillis() - started < ownPress) return true
    end()
    return false
  }

  /** A window that turned or was resized doesn't match its picture any more. */
  override fun onSizeChanged(width: Int, height: Int, oldWidth: Int, oldHeight: Int) {
    if (width != picture.width || height != picture.height) end()
  }

  fun endUnlessPlaying() {
    if (show == null) end()
  }

  fun play(scene: SweepScene, pictures: SweepPictures, onWhole: () -> Unit) {
    if (isOver || show != null) return onWhole()
    this.onWhole = onWhole
    val show = SweepShow(scene, pictures, picture)
    this.show = show
    val rest = scene.rest.toFloat()
    animator = ValueAnimator.ofFloat(0f, 1f).apply {
      duration = (scene.duration + scene.rest).toLong()
      interpolator = LinearInterpolator()
      addUpdateListener {
        val time = it.currentPlayTime.toFloat()
        val at = time / scene.duration.toFloat()
        if (at < 1) {
          show.seek(at)
          settle(show)
        } else {
          show.seek(1f)
          if (!isWhole) finish()
          val share = ((time - scene.duration.toFloat()) / rest).coerceIn(0f, 1f)
          show.rest = 1 - FADE.getInterpolation(share)
        }
        invalidate()
      }
      addListener(object : AnimatorListenerAdapter() {
        // The stage's: a bare `end()` in here is the animator's own.
        override fun onAnimationEnd(animation: Animator) = this@SweepStage.end()
      })
      start()
    }
  }

  /** The new screen settles from a little large, behind the picture. */
  private fun settle(show: SweepShow) {
    val app = app ?: return
    val scale = show.front["page"]
    app.pivotX = show.x * density - app.left
    app.pivotY = show.y * density - app.top
    app.scaleX = scale
    app.scaleY = scale
  }

  /** The new screen is whole. Only the light on its edges is still there. */
  private fun finish() {
    isWhole = true
    app?.scaleX = 1f
    app?.scaleY = 1f
    onWhole?.invoke()
    onWhole = null
  }

  fun end() {
    if (isOver) return
    isOver = true
    finish()
    animator?.cancel()
    visibility = GONE
    // A parent that is handing out a touch still counts on its children.
    window.post { window.removeView(this) }
  }

  override fun onDraw(canvas: Canvas) {
    val show = show
    if (show == null) {
      canvas.drawBitmap(picture, 0f, 0f, null)
      return
    }
    canvas.scale(density, density)
    val width = width / density
    val height = height / density
    if (!isWhole) show.draw(canvas, width, height, density)
    show.drawRim(canvas, width, height)
  }

  private companion object {
    val FADE = AccelerateDecelerateInterpolator()
  }
}

/** Keyframes with straight lines between them; `at` runs from 0 to 1. */
private class SweepTrack(frames: List<Map<String, Double>>) {
  private val columns = frames.first().keys.associateWith { key ->
    FloatArray(frames.size) { (frames[it][key] ?: 0.0).toFloat() }
  }
  private val times = columns.getValue("at")
  private var index = 0
  private var share = 0f

  /** Time only runs forwards. */
  fun seek(at: Float) {
    while (index < times.size - 2 && times[index + 1] <= at) index++
    share = ((at - times[index]) / (times[index + 1] - times[index])).coerceIn(0f, 1f)
  }

  operator fun get(key: String): Float {
    val column = columns.getValue(key)
    return column[index] + (column[index + 1] - column[index]) * share
  }
}

/** One sweep, drawn in density-independent pixels at the moment it was sought to. */
private class SweepShow(
  private val scene: SweepScene,
  private val pictures: SweepPictures,
  picture: Bitmap
) {
  val x = scene.x.toFloat()
  val y = scene.y.toFloat()
  val front = SweepTrack(scene.front)
  var rest = 1f

  private val wave = SweepTrack(scene.wave)
  private val leaving = SweepTrack(scene.leaving)
  private val light = SweepTrack(scene.light)
  private val near = SweepTrack(scene.near)
  private val far = SweepTrack(scene.far)
  private val rim = SweepTrack(scene.rim)
  private val tracks = listOf(front, wave, leaving, light, near, far, rim)

  private val half = scene.box.toFloat() / 2
  private val square = RectF(-half, -half, half, half)
  private val screen = RectF()
  private val paint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)
  private val dust = Paint(Paint.ANTI_ALIAS_FLAG)
  private val nearColors = getColors(scene.nearDust)
  private val farColors = getColors(scene.farDust)

  // The old screen, seen through the front's soft edge: solid outside it.
  private val matrix = Matrix()
  private val reach = scene.edge.last().radius.toFloat()
  private val old = BitmapShader(picture, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP)
  private val hole = RadialGradient(
    0f, 0f, 1f,
    scene.edge.map { Color.argb(((1 - it.opacity) * 255).toInt(), 0, 0, 0) }.toIntArray(),
    scene.edge.map { it.radius.toFloat() / reach }.toFloatArray(),
    Shader.TileMode.CLAMP
  )
  private val veil = Paint(Paint.FILTER_BITMAP_FLAG).apply {
    shader = ComposeShader(old, hole, PorterDuff.Mode.DST_IN)
  }

  private fun getColors(specks: List<SweepSpeck>) = IntArray(specks.size) {
    val color = Color.parseColor(specks[it].color)
    Color.argb(
      (specks[it].opacity * 255).toInt(), Color.red(color), Color.green(color), Color.blue(color)
    )
  }

  fun seek(at: Float) = tracks.forEach { it.seek(at) }

  fun draw(canvas: Canvas, width: Float, height: Float, density: Float) {
    val grown = leaving["scale"]
    matrix.setScale(1 / density, 1 / density)
    matrix.postScale(grown, grown, x, y)
    old.setLocalMatrix(matrix)
    // A radius of nothing has no inverse, and would draw no picture at all.
    val open = front["opacity"] * reach * half
    matrix.setScale(max(front["x"] * open, 0.01f), max(front["y"] * open, 0.01f))
    matrix.postTranslate(x, y)
    hole.setLocalMatrix(matrix)
    canvas.drawRect(0f, 0f, width, height, veil)

    drawLight(canvas, pictures.glow, light["glowTurn"])
    drawLight(canvas, pictures.light, light["turn"])
    drawDust(canvas, scene.nearDust, nearColors, near)
    drawDust(canvas, scene.farDust, farColors, far)
  }

  fun drawRim(canvas: Canvas, width: Float, height: Float) {
    val picture = pictures.rim ?: return
    screen.set(0f, 0f, width, height)
    paint.alpha = (rim["opacity"] * rest * 255).toInt()
    canvas.drawBitmap(picture, null, screen, paint)
  }

  private fun drawLight(canvas: Canvas, picture: Bitmap?, turn: Float) {
    if (picture == null) return
    canvas.save()
    canvas.translate(x, y)
    canvas.scale(wave["x"], wave["y"])
    canvas.rotate(turn)
    paint.alpha = (light["opacity"] * 255).toInt()
    canvas.drawBitmap(picture, null, square, paint)
    canvas.restore()
  }

  private fun drawDust(
    canvas: Canvas, specks: List<SweepSpeck>, colors: IntArray, sheet: SweepTrack
  ) {
    val opacity = sheet["opacity"]
    canvas.save()
    canvas.scale(sheet["x"], sheet["y"], x, y)
    for ((index, speck) in specks.withIndex()) {
      dust.color = colors[index]
      dust.alpha = (dust.alpha * opacity).toInt()
      canvas.drawCircle(
        speck.x.toFloat(), speck.y.toFloat(), speck.size.toFloat() / 2, dust
      )
    }
    canvas.restore()
  }
}
