package app.fabricatorui.sweep

import android.animation.ValueAnimator
import android.app.Activity
import android.graphics.Bitmap
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.view.PixelCopy
import android.view.View
import android.view.ViewGroup
import com.facebook.react.bridge.ReactContext
import com.facebook.react.uimanager.UIManagerHelper
import expo.modules.kotlin.Promise
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record

class SweepCapture : Record {
  @Field val target: Int? = null
  @Field val longestHold: Double = 1000.0
  @Field val ownPress: Double = 300.0
}

class SweepEdge : Record {
  @Field val radius: Double = 0.0
  @Field val opacity: Double = 0.0
}

class SweepSpeck : Record {
  @Field val x: Double = 0.0
  @Field val y: Double = 0.0
  @Field val size: Double = 0.0
  @Field val opacity: Double = 0.0
  @Field val color: String = "#ffffff"
}

class SweepTable : Record {
  @Field val angles: Int = 0
  @Field val radii: Int = 0
}

class SweepScene : Record {
  @Field val duration: Double = 0.0
  @Field val rest: Double = 0.0
  @Field val x: Double = 0.0
  @Field val y: Double = 0.0
  @Field val box: Double = 0.0
  @Field val edge: List<SweepEdge> = emptyList()
  @Field val front: List<Map<String, Double>> = emptyList()
  @Field val wave: List<Map<String, Double>> = emptyList()
  @Field val leaving: List<Map<String, Double>> = emptyList()
  @Field val light: List<Map<String, Double>> = emptyList()
  @Field val near: List<Map<String, Double>> = emptyList()
  @Field val far: List<Map<String, Double>> = emptyList()
  @Field val rim: List<Map<String, Double>> = emptyList()
  @Field val nearDust: List<SweepSpeck> = emptyList()
  @Field val farDust: List<SweepSpeck> = emptyList()
  @Field val lightSize: SweepTable = SweepTable()
  @Field val glowSize: SweepTable = SweepTable()
}

class SweepNativeModule : Module() {
  private var stage: SweepStage? = null

  override fun definition() = ModuleDefinition {
    Name("SweepNative")

    AsyncFunction("capture") { options: SweepCapture, promise: Promise ->
      capture(options, promise)
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("play") {
        scene: SweepScene, light: ByteArray, glow: ByteArray, rim: ByteArray, promise: Promise ->
      val stage = stage ?: return@AsyncFunction promise.resolve(null)
      Thread {
        val pictures = SweepPictures(
          light = drawSweepTable(light, scene.lightSize, 256),
          glow = drawSweepTable(glow, scene.glowSize, 128),
          rim = makeSweepPicture(rim)
        )
        Handler(Looper.getMainLooper()).post {
          stage.play(scene, pictures) { promise.resolve(null) }
        }
      }.start()
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("cancel") { stage?.end() }.runOnQueue(Queues.MAIN)

    OnActivityEntersBackground { stage?.end() }
    OnActivityDestroys { stage?.end() }
  }

  private fun capture(options: SweepCapture, promise: Promise) {
    val activity = appContext.currentActivity
    val window = activity?.window?.decorView as? ViewGroup
    val target = options.target?.let { findView(it) }
    if (
      window == null ||
      // The system's "Remove animations".
      Build.VERSION.SDK_INT < Build.VERSION_CODES.O ||
      !ValueAnimator.areAnimatorsEnabled() ||
      window.width == 0 ||
      // Another window is on top, such as React Native's Modal.
      !window.hasWindowFocus()
    ) {
      promise.resolve(null)
      return
    }
    photograph(activity, window) { picture ->
      if (picture == null) {
        promise.resolve(null)
        return@photograph
      }
      val next = SweepStage(window, picture, options.ownPress.toLong())
      window.addView(next, ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
      next.postDelayed({ next.endUnlessPlaying() }, options.longestHold.toLong())
      stage?.end()
      stage = next
      val density = window.resources.displayMetrics.density.toDouble()
      val screen = mutableMapOf(
        "width" to window.width / density,
        "height" to window.height / density
      )
      if (target != null && target.isAttachedToWindow) {
        val place = IntArray(2).also { target.getLocationInWindow(it) }
        screen["x"] = (place[0] + target.width / 2.0) / density
        screen["y"] = (place[1] + target.height / 2.0) / density
      }
      promise.resolve(screen)
    }
  }

  private fun findView(tag: Int): View? {
    val context = appContext.reactContext as? ReactContext ?: return null
    return UIManagerHelper.getUIManagerForReactTag(context, tag)?.resolveView(tag)
  }

  /** The window as it was last drawn, without drawing it again. */
  private fun photograph(activity: Activity, window: View, onPicture: (Bitmap?) -> Unit) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return onPicture(null)
    val picture = Bitmap.createBitmap(window.width, window.height, Bitmap.Config.ARGB_8888)
    try {
      PixelCopy.request(
        activity.window,
        picture,
        { result ->
          // The texture is made while the new screen mounts, not in the first frame.
          if (result == PixelCopy.SUCCESS) picture.prepareToDraw()
          onPicture(if (result == PixelCopy.SUCCESS) picture else null)
        },
        Handler(Looper.getMainLooper())
      )
    } catch (_: IllegalArgumentException) {
      // Nothing has been drawn yet.
      onPicture(null)
    }
  }
}
