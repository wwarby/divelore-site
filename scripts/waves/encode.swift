// Squeezes a master from waves.swift for the web: encode <master.mov> <out.mp4> <hevc|h264> <width> <height> <kbit/s>
// The film runs a second past its loop, for assets/js/surface.js to cross over in.
import AVFoundation
import VideoToolbox

let a = CommandLine.arguments, hevc = a[3] == "hevc", W = Int(a[4])!, H = Int(a[5])!, rate = Int(a[6])! * 1000
let asset = AVURLAsset(url: URL(fileURLWithPath: a[1])), out = URL(fileURLWithPath: a[2])
if FileManager.default.fileExists(atPath: out.path) { fatalError("\(out.path) exists: move it away first") }
let gate = DispatchSemaphore(value: 0)
_ = Task {
  let track = try await asset.loadTracks(withMediaType: .video)[0], fps = try await track.load(.nominalFrameRate)
  let format = hevc ? kCVPixelFormatType_420YpCbCr10BiPlanarVideoRange : kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange
  let settings: [String: Any] = [kCVPixelBufferPixelFormatTypeKey as String: format, kCVPixelBufferWidthKey as String: W, kCVPixelBufferHeightKey as String: H]
  let writer = try AVAssetWriter(outputURL: out, fileType: .mp4); writer.shouldOptimizeForNetworkUse = true
  var how: [String: Any] = [AVVideoAverageBitRateKey: rate, AVVideoExpectedSourceFrameRateKey: fps, AVVideoMaxKeyFrameIntervalKey: Int(fps * 6), AVVideoAllowFrameReorderingKey: true,
    AVVideoProfileLevelKey: hevc ? kVTProfileLevel_HEVC_Main10_AutoLevel as String : AVVideoProfileLevelH264HighAutoLevel]
  if !hevc { how[AVVideoH264EntropyModeKey] = AVVideoH264EntropyModeCABAC }
  let to = AVAssetWriterInput(mediaType: .video, outputSettings: [AVVideoCodecKey: hevc ? AVVideoCodecType.hevc : .h264, AVVideoWidthKey: W, AVVideoHeightKey: H, AVVideoCompressionPropertiesKey: how,
    AVVideoColorPropertiesKey: [AVVideoColorPrimariesKey: AVVideoColorPrimaries_ITU_R_709_2, AVVideoTransferFunctionKey: AVVideoTransferFunction_ITU_R_709_2, AVVideoYCbCrMatrixKey: AVVideoYCbCrMatrix_ITU_R_709_2]])
  to.performsMultiPassEncodingIfSupported = true; writer.add(to); writer.startWriting(); writer.startSession(atSourceTime: .zero)
  let length = try await asset.load(.duration)
  for (range, shift) in [(CMTimeRange(start: .zero, duration: length), CMTime.zero), (CMTimeRange(start: .zero, duration: CMTime(value: 1, timescale: 1)), length)] {
    let reader = try AVAssetReader(asset: asset); reader.timeRange = range
    let from = AVAssetReaderTrackOutput(track: track, outputSettings: settings); reader.add(from); reader.startReading()
    while let s = from.copyNextSampleBuffer() {
      guard CMSampleBufferGetNumSamples(s) > 0 else { continue }
      while !to.isReadyForMoreMediaData { usleep(500) }
      var moved: CMSampleBuffer?; var when = CMSampleTimingInfo(duration: CMSampleBufferGetDuration(s), presentationTimeStamp: CMSampleBufferGetPresentationTimeStamp(s) + shift, decodeTimeStamp: .invalid)
      CMSampleBufferCreateCopyWithNewTiming(allocator: nil, sampleBuffer: s, sampleTimingEntryCount: 1, sampleTimingArray: &when, sampleBufferOut: &moved); to.append(moved!)
    }
  }
  to.markAsFinished(); await writer.finishWriting(); print(out.lastPathComponent, writer.status == .completed ? "ok" : "failed: \(String(describing: writer.error))"); gate.signal()
}
gate.wait()
