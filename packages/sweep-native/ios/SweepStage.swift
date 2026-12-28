import UIKit

/// Keyframes with straight lines between them; `at` runs from 0 to 1.
typealias SweepFrames = [[String: Double]]

/// The old screen as a picture on top of the app, and the light that opens it.
/// Every layer is handed its whole animation at once and the system's render
/// server plays it, so a busy app can't make it drop frames.
final class SweepStage: UIView {
  /// The old screen, in a container that holds still while the picture grows.
  private let picture: UIView
  private let veil = UIView()
  private let ownPress: TimeInterval
  private let started = CACurrentMediaTime()
  private var isPlaying = false
  private var isWhole = false
  private var isOver = false
  private var onWhole: (() -> Void)?

  init?(over window: UIWindow, longestHold: TimeInterval, ownPress: TimeInterval) {
    guard let picture = window.snapshotView(afterScreenUpdates: false) else { return nil }
    self.picture = picture
    self.ownPress = ownPress
    super.init(frame: window.bounds)
    autoresizingMask = [.flexibleWidth, .flexibleHeight]
    accessibilityElementsHidden = true
    // Over whatever the change presents.
    layer.zPosition = 10_000
    veil.frame = bounds
    picture.frame = bounds
    veil.addSubview(picture)
    addSubview(veil)
    window.addSubview(self)
    DispatchQueue.main.asyncAfter(deadline: .now() + longestHold) { [weak self] in
      guard let self, !self.isPlaying else { return }
      self.end()
    }
  }

  @available(*, unavailable)
  required init?(coder: NSCoder) { fatalError("init(coder:) is not supported") }

  /// Touches go to the new screen, and end the sweep. Those of the press that
  /// started it go nowhere: they were meant for the old one.
  override func hitTest(_ point: CGPoint, with event: UIEvent?) -> UIView? {
    if isWhole || isOver { return nil }
    if CACurrentMediaTime() - started < ownPress { return self }
    if event?.type == .touches {
      DispatchQueue.main.async { self.end() }
    }
    return nil
  }

  /// A window that turned or was resized doesn't match its picture any more.
  override func layoutSubviews() {
    super.layoutSubviews()
    if bounds.size != veil.bounds.size { end() }
  }

  func play(_ scene: SweepSceneRecord, _ pictures: SweepPictures, onWhole: @escaping () -> Void) {
    guard !isOver, !isPlaying else { return onWhole() }
    isPlaying = true
    self.onWhole = onWhole
    // Touches follow the order of the views, whatever their layers' depth.
    superview?.bringSubviewToFront(self)
    let duration = scene.duration / 1000
    let rest = scene.rest / 1000
    let clock = SweepClock(began: CACurrentMediaTime(), duration: duration)
    let origin = CGPoint(x: scene.x, y: scene.y)
    let anchor = CGPoint(x: origin.x / bounds.width, y: origin.y / bounds.height)

    CATransaction.begin()
    CATransaction.setDisableActions(true)

    // The old screen, with a soft hole the size of the front.
    let reach = scene.box / 2 * (scene.edge.last?.radius ?? 1)
    let hole = CAGradientLayer()
    hole.type = .radial
    hole.frame = bounds
    hole.startPoint = anchor
    hole.colors = scene.edge.map { UIColor(white: 0, alpha: 1 - $0.opacity).cgColor }
    hole.locations = scene.edge.map {
      NSNumber(value: $0.radius / (scene.edge.last?.radius ?? 1))
    }
    veil.layer.mask = hole
    clock.play(hole, "endPoint", scene.front) { frame in
      let open = (frame["opacity"] ?? 1) * reach
      return CGPoint(
        x: (origin.x + max((frame["x"] ?? 0) * open, 0.01)) / self.bounds.width,
        y: (origin.y + max((frame["y"] ?? 0) * open, 0.01)) / self.bounds.height)
    }
    picture.layer.anchorPoint = anchor
    picture.layer.position = origin
    clock.play(picture.layer, "transform.scale", scene.leaving) { $0["scale"] ?? 1 }

    // The new screen settles from a little large. Only its picture moves: the
    // layers keep their own transforms, so touches land where things will be.
    for app in superview?.layer.sublayers ?? [] where app !== layer {
      let away = CGPoint(x: origin.x - app.position.x, y: origin.y - app.position.y)
      clock.play(app, "transform", scene.front, forKey: Self.settling) { frame in
        let scale = frame["page"] ?? 1
        return CATransform3DScale(
          CATransform3DMakeTranslation(away.x * (1 - scale), away.y * (1 - scale), 0),
          scale, scale, 1)
      }
    }

    for (image, turn) in [(pictures.glow, "glowTurn"), (pictures.light, "turn")] {
      let square = CALayer()
      square.bounds = CGRect(x: 0, y: 0, width: scene.box, height: scene.box)
      square.position = origin
      let light = CALayer()
      light.frame = square.bounds
      light.contents = image
      square.addSublayer(light)
      layer.addSublayer(square)
      clock.play(square, "transform", scene.wave) {
        CATransform3DMakeScale($0["x"] ?? 1, $0["y"] ?? 1, 1)
      }
      clock.play(light, "transform.rotation.z", scene.light) { ($0[turn] ?? 0) * .pi / 180 }
      clock.play(light, "opacity", scene.light) { $0["opacity"] ?? 0 }
    }

    for (specks, frames) in [(scene.nearDust, scene.near), (scene.farDust, scene.far)] {
      let sheet = CALayer()
      sheet.bounds = bounds
      sheet.anchorPoint = anchor
      sheet.position = origin
      for speck in specks {
        let dot = CALayer()
        dot.frame = CGRect(
          x: speck.x - speck.size / 2, y: speck.y - speck.size / 2,
          width: speck.size, height: speck.size)
        dot.cornerRadius = speck.size / 2
        dot.backgroundColor = speck.color.withAlphaComponent(speck.opacity).cgColor
        sheet.addSublayer(dot)
      }
      layer.addSublayer(sheet)
      clock.play(sheet, "transform", frames) {
        CATransform3DMakeScale($0["x"] ?? 1, $0["y"] ?? 1, 1)
      }
      clock.play(sheet, "opacity", frames) { $0["opacity"] ?? 0 }
    }

    // The light left on the edges fades over a screen that is already in use.
    let rim = CALayer()
    rim.frame = bounds
    rim.contents = pictures.rim
    layer.addSublayer(rim)
    clock.play(rim, "opacity", scene.rim) { $0["opacity"] ?? 0 }
    let fade = CABasicAnimation(keyPath: "opacity")
    fade.fromValue = 1
    fade.toValue = 0
    fade.beginTime = clock.began + duration
    fade.duration = rest
    fade.timingFunction = CAMediaTimingFunction(name: .easeInEaseOut)
    fade.fillMode = .forwards
    fade.isRemovedOnCompletion = false
    rim.add(fade, forKey: "fade")

    CATransaction.commit()

    DispatchQueue.main.asyncAfter(deadline: .now() + duration) { [weak self] in
      self?.settle(keeping: rim)
    }
    DispatchQueue.main.asyncAfter(deadline: .now() + duration + rest) { [weak self] in
      self?.end()
    }
  }

  /// The new screen is whole. Only the light on its edges is still there.
  private func settle(keeping rim: CALayer) {
    guard !isOver else { return }
    isWhole = true
    veil.removeFromSuperview()
    for other in layer.sublayers ?? [] where other !== rim { other.removeFromSuperlayer() }
    release()
  }

  func end() {
    guard !isOver else { return }
    isOver = true
    release()
    removeFromSuperview()
  }

  private func release() {
    for app in superview?.layer.sublayers ?? [] { app.removeAnimation(forKey: Self.settling) }
    onWhole?()
    onWhole = nil
  }

  private static let settling = "sweep"
}

/// One start and one length for every layer: apart by a frame, they would tear.
private struct SweepClock {
  let began: CFTimeInterval
  let duration: CFTimeInterval

  func play(
    _ layer: CALayer, _ property: String, _ frames: SweepFrames, forKey key: String? = nil,
    _ value: (([String: Double]) -> Any)
  ) {
    let animation = CAKeyframeAnimation(keyPath: property)
    animation.keyTimes = frames.map { NSNumber(value: $0["at"] ?? 0) }
    animation.values = frames.map(value)
    animation.beginTime = began
    animation.duration = duration
    animation.fillMode = .both
    animation.isRemovedOnCompletion = false
    animation.preferredFrameRateRange = CAFrameRateRange(minimum: 80, maximum: 120, preferred: 120)
    layer.add(animation, forKey: key ?? property)
  }
}
