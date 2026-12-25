import UIKit

struct SweepPictures {
  let light: CGImage?
  let glow: CGImage?
  let rim: CGImage?
}

/// The light as a square picture. Its table has a row for each distance from the
/// middle and a column for each angle; a pixel is read between the four nearest.
func drawSweepTable(_ table: Data, _ steps: SweepTableRecord, size: Int) -> CGImage? {
  let (angles, radii) = (steps.angles, steps.radii)
  guard angles > 0, radii > 1, table.count == angles * radii * 4 else { return nil }
  var pixels = Data(count: size * size * 4)
  table.withUnsafeBytes { (from: UnsafeRawBufferPointer) in
    pixels.withUnsafeMutableBytes { (to: UnsafeMutableRawBufferPointer) in
      for row in 0..<size {
        let y = (Float(row) + 0.5) / Float(size) * 2 - 1
        for column in 0..<size {
          let x = (Float(column) + 0.5) / Float(size) * 2 - 1
          let distance = (x * x + y * y).squareRoot() * Float(radii - 1)
          let inner = Int(distance)
          if inner >= radii - 1 { continue }
          let outward = distance - Float(inner)
          let turn = atan2(y, x) / (2 * .pi)
          let place = (turn < 0 ? turn + 1 : turn) * Float(angles)
          let first = Int(place) % angles
          let along = place - place.rounded(.down)
          let a = (inner * angles + first) * 4
          let b = (inner * angles + (first + 1) % angles) * 4
          let below = angles * 4
          let pixel = (row * size + column) * 4
          for channel in 0..<4 {
            let near = mix(from[a + channel], from[b + channel], along)
            let far = mix(from[a + below + channel], from[b + below + channel], along)
            to[pixel + channel] = UInt8(near + (far - near) * outward)
          }
        }
      }
    }
  }
  return makeSweepPicture(pixels)
}

private func mix(_ from: UInt8, _ to: UInt8, _ share: Float) -> Float {
  Float(from) + (Float(to) - Float(from)) * share
}

/// A square of RGBA with premultiplied alpha.
func makeSweepPicture(_ pixels: Data) -> CGImage? {
  let size = Int((Double(pixels.count) / 4).squareRoot())
  guard size > 0, let space = CGColorSpace(name: CGColorSpace.sRGB),
    let provider = CGDataProvider(data: pixels as CFData)
  else { return nil }
  return CGImage(
    width: size, height: size, bitsPerComponent: 8, bitsPerPixel: 32, bytesPerRow: size * 4,
    space: space, bitmapInfo: CGBitmapInfo(rawValue: CGImageAlphaInfo.premultipliedLast.rawValue),
    provider: provider, decode: nil, shouldInterpolate: true, intent: .defaultIntent)
}
