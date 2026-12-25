import ExpoModulesCore

struct SweepCaptureRecord: Record {
  @Field var target: Int?
  @Field var longestHold: Double = 1000
  @Field var ownPress: Double = 300
}

struct SweepEdgeRecord: Record {
  @Field var radius: Double = 0
  @Field var opacity: Double = 0
}

struct SweepSpeckRecord: Record {
  @Field var x: Double = 0
  @Field var y: Double = 0
  @Field var size: Double = 0
  @Field var opacity: Double = 0
  @Field var color: UIColor = .white
}

struct SweepTableRecord: Record {
  @Field var angles: Int = 0
  @Field var radii: Int = 0
}

struct SweepSceneRecord: Record {
  @Field var duration: Double = 0
  @Field var rest: Double = 0
  @Field var x: Double = 0
  @Field var y: Double = 0
  @Field var box: Double = 0
  @Field var edge: [SweepEdgeRecord] = []
  @Field var front: SweepFrames = []
  @Field var wave: SweepFrames = []
  @Field var leaving: SweepFrames = []
  @Field var light: SweepFrames = []
  @Field var near: SweepFrames = []
  @Field var far: SweepFrames = []
  @Field var rim: SweepFrames = []
  @Field var nearDust: [SweepSpeckRecord] = []
  @Field var farDust: [SweepSpeckRecord] = []
  @Field var lightSize = SweepTableRecord()
  @Field var glowSize = SweepTableRecord()
}

public final class SweepNativeModule: Module {
  private var stage: SweepStage?

  public func definition() -> ModuleDefinition {
    Name("SweepNative")

    AsyncFunction("capture") { (options: SweepCaptureRecord) -> [String: Double]? in
      MainActor.assumeIsolated { self.capture(options) }
    }.runOnQueue(.main)

    AsyncFunction("play") {
      (scene: SweepSceneRecord, light: Data, glow: Data, rim: Data, promise: Promise) in
      guard let stage = MainActor.assumeIsolated({ self.stage }) else { return promise.resolve() }
      DispatchQueue.global(qos: .userInteractive).async {
        let pictures = SweepPictures(
          light: drawSweepTable(light, scene.lightSize, size: 256),
          glow: drawSweepTable(glow, scene.glowSize, size: 128),
          rim: makeSweepPicture(rim)
        )
        DispatchQueue.main.async {
          stage.play(scene, pictures) { promise.resolve() }
        }
      }
    }.runOnQueue(.main)

    AsyncFunction("cancel") {
      MainActor.assumeIsolated { self.stage?.end() }
    }.runOnQueue(.main)

    OnAppEntersBackground {
      MainActor.assumeIsolated { self.stage?.end() }
    }
  }

  @MainActor
  private func capture(_ options: SweepCaptureRecord) -> [String: Double]? {
    let target = options.target.flatMap {
      appContext?.findView(withTag: $0, ofType: UIView.self)
    }
    guard
      let window = target?.window ?? Utilities.keyWindow(),
      !UIAccessibility.isReduceMotionEnabled,
      UIApplication.shared.applicationState == .active,
      let next = SweepStage(
        over: window,
        longestHold: options.longestHold / 1000,
        ownPress: options.ownPress / 1000
      )
    else { return nil }
    // Photographed first: the new sweep opens over what the last one showed.
    stage?.end()
    stage = next
    var screen = [
      "width": Double(window.bounds.width), "height": Double(window.bounds.height),
    ]
    if let target {
      let middle = target.convert(
        CGPoint(x: target.bounds.midX, y: target.bounds.midY), to: window)
      screen["x"] = Double(middle.x)
      screen["y"] = Double(middle.y)
    }
    return screen
  }
}
