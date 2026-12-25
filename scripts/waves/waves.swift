// Renders the looping sea at the top of the home page. See render.sh.
//   waves <wide|tall> still <seconds> <out.png>
//   waves <wide|tall> film <master.mov>
import AVFoundation
import CoreImage
import Metal

let args = CommandLine.arguments, wide = args[1] == "wide", film = args[2] == "film"
let env = ProcessInfo.processInfo.environment
func num(_ k: String, _ d: Double) -> Double { Double(env[k] ?? "") ?? d }
let LOOP = 12.0, FPS = num("FPS", 60), SPP = Int(num("SPP", film ? 14 : 32)), SPEED = 0.30
let scaleBy = num("SCALE", 1)
let W = Int((wide ? 2560 : 1080) * scaleBy) & ~1, H = Int((wide ? 1440 : 1920) * scaleBy) & ~1

let dev = MTLCreateSystemDefaultDevice()!, queue = dev.makeCommandQueue()!
let here = URL(fileURLWithPath: #filePath).deletingLastPathComponent()
let opts = MTLCompileOptions(); opts.languageVersion = .version3_0
let lib = try! dev.makeLibrary(source: String(contentsOf: here.appendingPathComponent("waves.metal"), encoding: .utf8), options: opts)
func pipe(_ n: String) -> MTLComputePipelineState { try! dev.makeComputePipelineState(function: lib.makeFunction(name: n)!) }
let pWaves = pipe("waves"), pPhotons = pipe("photons"), pGather = pipe("gather"), pSky = pipe("sky"), pView = pipe("view"), pShow = pipe("show"), pLuma = pipe("luma"), pChroma = pipe("chroma")

struct Wave { var k: SIMD2<Float>; var amp: Float; var phase: Float; var w: Float; var pad: Float = 0 }
struct Scene {
  var time: Float, aspect: Float, tanY: Float, line: Float
  var tile: SIMD4<Float>, count: SIMD4<Float>
  var eye: Float, port: Float, camY: Float, camX: Float
  var seed: UInt32, spp: UInt32, sunAz: Float, sunEl: Float
}
struct Dice { var s: UInt64; mutating func next() -> Double { s = s &* 6364136223846793005 &+ 1442695040888963407; let x = (s >> 33) ^ s; return Double((x &* 0xff51afd7ed558ccd) >> 11) / Double(1 << 53) } }

// Four sizes of wave, each on its own repeating tile. rms: how steep that size is.
let tiles: [Double] = [61, 11.3, 2.3, 0.47], rms: [Double] = [0.020, 0.034, 0.050, 0.036], wind = 0.55 * Double.pi
var dice = Dice(s: UInt64(num("SEED", 7)))
var sets: [[Wave]] = tiles.enumerated().map { i, L in
  var set: [Wave] = []; var sum = 0.0
  for y in -11...11 { for x in -11...11 {
    let n = hypot(Double(x), Double(y)); let a = dice.next(), b = dice.next(), c = dice.next()
    if n < 1.9 || n > 11 { continue }
    let k = 2 * .pi * n / L, th = atan2(Double(y), Double(x)) - wind, spread = pow(cos(th / 2) * cos(th / 2), i < 2 ? 3 : 1.4) + 0.02
    let gauss = sqrt(-2 * log(max(1e-9, a))) * cos(2 * .pi * b), amp = gauss * spread / (n * n)
    let speed = sqrt(9.81 * k + 7.3e-5 * k * k * k) * SPEED, turns = max(1, (speed * LOOP / (2 * .pi)).rounded())
    sum += amp * amp * k * k / 2
    set.append(Wave(k: [Float(2 * .pi * Double(x) / L), Float(2 * .pi * Double(y) / L)], amp: Float(amp), phase: Float(c * 2 * .pi), w: Float(2 * .pi * turns / LOOP)))
  } }
  let s = Float(rms[i] / sqrt(sum)); for j in set.indices { set[j].amp *= s }
  return set
}
let buffers = sets.map { dev.makeBuffer(bytes: $0, length: MemoryLayout<Wave>.stride * $0.count)! }

func tex(_ w: Int, _ h: Int, _ f: MTLPixelFormat, mips: Bool = false, slices: Int = 0, shared: Bool = false) -> MTLTexture {
  let d = MTLTextureDescriptor.texture2DDescriptor(pixelFormat: f, width: w, height: h, mipmapped: mips)
  if slices > 0 { d.textureType = .type2DArray; d.arrayLength = slices }
  d.usage = [.shaderRead, .shaderWrite, .pixelFormatView]; d.storageMode = shared ? .shared : .private
  return dev.makeTexture(descriptor: d)!
}
let sea = tex(512, 512, .rgba32Float, mips: true, slices: 4), light = tex(512, 512, .r32Float, mips: true), skyTex = tex(12288, 1024, .rgba16Float)
let slices = (0..<4).map { sea.makeTextureView(pixelFormat: .rgba32Float, textureType: .type2D, levels: 0..<1, slices: $0..<($0 + 1))! }
let light0 = light.makeTextureView(pixelFormat: .r32Float, textureType: .type2D, levels: 0..<1, slices: 0..<1)!
let acc = tex(W, H, .rgba32Float), shown = tex(W, H, .rgba16Float, shared: true)
let bins = dev.makeBuffer(length: 512 * 512 * 4)!; memset(bins.contents(), 0, bins.length)

func run(_ body: (MTLCommandBuffer) -> Void) { let c = queue.makeCommandBuffer()!; body(c); c.commit(); c.waitUntilCompleted(); if let e = c.error { fatalError("\(e)") } }
func go(_ c: MTLCommandBuffer, _ p: MTLComputePipelineState, _ w: Int, _ h: Int, _ set: (MTLComputeCommandEncoder) -> Void) {
  let e = c.makeComputeCommandEncoder()!; e.setComputePipelineState(p); set(e)
  e.dispatchThreads(MTLSize(width: w, height: h, depth: 1), threadsPerThreadgroup: MTLSize(width: 16, height: 16, depth: 1)); e.endEncoding()
}

let sunAz = Float(num("SUNAZ", wide ? 0.40 : 0.27)), sunEl = Float(num("SUNEL", wide ? 0.33 : 0.40))
var sun = SIMD3<Float>(sin(sunAz) * cos(sunEl), sin(sunEl), -cos(sunAz) * cos(sunEl))
for band in stride(from: 0, to: 1024, by: 64) { var row = UInt32(band); run { c in go(c, pSky, 12288, 64) { $0.setTexture(skyTex, index: 0); $0.setBytes(&sun, length: 16, index: 0); $0.setBytes(&row, length: 4, index: 1) } } }

/* The camera floats: it rides the waves longer than the picture is wide, so the waterline stays by the words. */
func ride(_ t: Double) -> Float {
  var h = 0.0; let port = 1.2
  for set in sets.prefix(3) { for w in set {
    let k = hypot(Double(w.k.x), Double(w.k.y)), blur = exp(-pow(k * 0.42, 2) / 2)
    h += Double(w.amp) * blur * cos(Double(w.k.y) * -port - Double(w.w) * t + Double(w.phase))
  } }
  return Float(h)
}

func frame(_ t: Double) {
  var S = Scene(time: Float(t), aspect: Float(W) / Float(H), tanY: wide ? 0.40 : 0.62, line: wide ? 0.5 : 0.45,
                tile: [Float(tiles[0]), Float(tiles[1]), Float(tiles[2]), Float(tiles[3])], count: .zero,
                eye: Float(num("EYE", wide ? 0.105 : 0.12)), port: 1.2, camY: ride(t), camX: 0, seed: 0, spp: UInt32(SPP), sunAz: sunAz, sunEl: sunEl)
  run { c in
    for i in 0..<4 { go(c, pWaves, 512, 512) { e in
      var which = SIMD2<UInt32>(UInt32(i), UInt32(sets[i].count))
      e.setTexture(slices[i], index: 0); e.setBuffer(buffers[i], offset: 0, index: 0); e.setBytes(&S, length: MemoryLayout<Scene>.stride, index: 1); e.setBytes(&which, length: 8, index: 2) } }
    go(c, pPhotons, 2048, 2048) { $0.setTexture(slices[1], index: 0); $0.setBuffer(bins, offset: 0, index: 0) }
    go(c, pGather, 512, 512) { $0.setBuffer(bins, offset: 0, index: 0); $0.setTexture(light0, index: 0) }
    let b = c.makeBlitCommandEncoder()!; b.generateMipmaps(for: sea); b.generateMipmaps(for: light); b.endEncoding()
    let r = MTLRenderPassDescriptor(); _ = r
  }
  for s in 0..<SPP { run { c in
    if s == 0 { go(c, pClear, W, H) { $0.setTexture(acc, index: 0) } }
    S.seed = UInt32(s)
    go(c, pView, W, H) { e in e.setTexture(sea, index: 0); e.setTexture(skyTex, index: 1); e.setTexture(light, index: 2); e.setTexture(acc, index: 3); e.setBytes(&S, length: MemoryLayout<Scene>.stride, index: 0) }
    if s == SPP - 1 { go(c, pShow, W, H) { $0.setTexture(acc, index: 0); $0.setTexture(shown, index: 1) } }
  } }
}
let pClear = pipe("clear")

if !film {
  let t0 = Date(); frame(Double(args[3])!); print("rendered in", Date().timeIntervalSince(t0))
  let ci = CIImage(mtlTexture: shown, options: [.colorSpace: CGColorSpace(name: CGColorSpace.sRGB)!])!.transformed(by: CGAffineTransform(scaleX: 1, y: -1)).transformed(by: CGAffineTransform(translationX: 0, y: CGFloat(H)))
  try! CIContext(mtlDevice: dev).writePNGRepresentation(of: ci, to: URL(fileURLWithPath: args[4]), format: .RGBA8, colorSpace: CGColorSpace(name: CGColorSpace.sRGB)!)
} else {
  // A near-lossless 10-bit master; encode.swift makes the small files from it.
  let url = URL(fileURLWithPath: args[3]); let writer = try! AVAssetWriter(outputURL: url, fileType: .mov)
  let colour = [AVVideoColorPrimariesKey: AVVideoColorPrimaries_ITU_R_709_2, AVVideoTransferFunctionKey: AVVideoTransferFunction_ITU_R_709_2, AVVideoYCbCrMatrixKey: AVVideoYCbCrMatrix_ITU_R_709_2]
  let input = AVAssetWriterInput(mediaType: .video, outputSettings: [AVVideoCodecKey: AVVideoCodecType.proRes422HQ, AVVideoWidthKey: W, AVVideoHeightKey: H, AVVideoColorPropertiesKey: colour])
  let pool = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: input, sourcePixelBufferAttributes: [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_420YpCbCr10BiPlanarVideoRange, kCVPixelBufferWidthKey as String: W, kCVPixelBufferHeightKey as String: H, kCVPixelBufferMetalCompatibilityKey as String: true])
  writer.add(input); writer.startWriting(); writer.startSession(atSourceTime: .zero)
  var cache: CVMetalTextureCache!; CVMetalTextureCacheCreate(nil, nil, dev, [kCVMetalTextureUsage: MTLTextureUsage([.shaderWrite, .shaderRead]).rawValue] as CFDictionary, &cache)
  let n = Int(LOOP * FPS), t0 = Date()
  for i in 0..<n { autoreleasepool {
    frame(Double(i) / FPS)
    var pb: CVPixelBuffer!; CVPixelBufferPoolCreatePixelBuffer(nil, pool.pixelBufferPool!, &pb)
    var y: CVMetalTexture!, uv: CVMetalTexture!; let usage = [kCVMetalTextureUsage: MTLTextureUsage([.shaderWrite, .shaderRead]).rawValue] as CFDictionary
    CVMetalTextureCacheCreateTextureFromImage(nil, cache, pb, usage, .r16Unorm, W, H, 0, &y); CVMetalTextureCacheCreateTextureFromImage(nil, cache, pb, usage, .rg16Unorm, W / 2, H / 2, 1, &uv)
    run { c in var q = SIMD2<Float>(0.5, 4)
      go(c, pLuma, W, H) { $0.setTexture(shown, index: 0); $0.setTexture(CVMetalTextureGetTexture(y)!, index: 1); $0.setBytes(&q, length: 8, index: 0) }
      go(c, pChroma, W / 2, H / 2) { $0.setTexture(shown, index: 0); $0.setTexture(CVMetalTextureGetTexture(uv)!, index: 1); $0.setBytes(&q, length: 8, index: 0) } }
    while !input.isReadyForMoreMediaData { usleep(500) }
    pool.append(pb, withPresentationTime: CMTime(value: CMTimeValue(i), timescale: CMTimeScale(FPS)))
    if i % 60 == 59 { print("\(i + 1)/\(n)", Int(Date().timeIntervalSince(t0)), "s"); fflush(stdout) }
  } }
  input.markAsFinished(); let done = DispatchSemaphore(value: 0); writer.finishWriting { done.signal() }; done.wait(); print(writer.status == .completed ? "done" : "failed \(String(describing: writer.error))")
}
