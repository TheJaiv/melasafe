// Raw RGBA pictures on standard input to a silent H.264 MP4, with the Mac's own encoder (C19). Called by make_video.py:
//   swift encode.swift <out.mp4> <width> <height> <pictures a second> <kbit/s>
import AVFoundation
import Foundation

let args = CommandLine.arguments
let url = URL(fileURLWithPath: args[1])
let (width, height, fps, kbps) = (Int(args[2])!, Int(args[3])!, Int32(args[4])!, Int(args[5])!)
try? FileManager.default.removeItem(at: url)

let writer = try AVAssetWriter(outputURL: url, fileType: .mp4)
writer.shouldOptimizeForNetworkUse = true // the index comes first, so a browser can start before it has the whole file
let input = AVAssetWriterInput(mediaType: .video, outputSettings: [
    AVVideoCodecKey: AVVideoCodecType.h264,
    AVVideoWidthKey: width,
    AVVideoHeightKey: height,
    AVVideoColorPropertiesKey: [
        AVVideoColorPrimariesKey: AVVideoColorPrimaries_ITU_R_709_2,
        AVVideoTransferFunctionKey: AVVideoTransferFunction_ITU_R_709_2,
        AVVideoYCbCrMatrixKey: AVVideoYCbCrMatrix_ITU_R_709_2,
    ],
    AVVideoCompressionPropertiesKey: [
        AVVideoAverageBitRateKey: kbps * 1000,
        AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel,
        AVVideoMaxKeyFrameIntervalKey: Int(fps) * 5,
    ],
])
input.expectsMediaDataInRealTime = false
let adaptor = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: input, sourcePixelBufferAttributes: [
    kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA,
    kCVPixelBufferWidthKey as String: width,
    kCVPixelBufferHeightKey as String: height,
])
writer.add(input)
guard writer.startWriting() else { fatalError("\(writer.error!)") }
writer.startSession(atSourceTime: .zero)

let bytes = width * height * 4
var picture: Int64 = 0
while let data = try FileHandle.standardInput.read(upToCount: bytes), !data.isEmpty {
    var whole = data
    while whole.count < bytes, let more = try FileHandle.standardInput.read(upToCount: bytes - whole.count), !more.isEmpty { whole.append(more) }
    guard whole.count == bytes else { fatalError("The last picture is cut short") }
    while !input.isReadyForMoreMediaData { usleep(2000) }
    var made: CVPixelBuffer?
    CVPixelBufferPoolCreatePixelBuffer(nil, adaptor.pixelBufferPool!, &made)
    let buffer = made!
    CVPixelBufferLockBaseAddress(buffer, [])
    let to = CVPixelBufferGetBaseAddress(buffer)!.assumingMemoryBound(to: UInt8.self)
    let stride = CVPixelBufferGetBytesPerRow(buffer)
    whole.withUnsafeBytes { (from: UnsafeRawBufferPointer) in
        for y in 0..<height {
            for x in 0..<width {
                let (i, o) = ((y * width + x) * 4, y * stride + x * 4)
                to[o] = from[i + 2] // RGBA to BGRA
                to[o + 1] = from[i + 1]
                to[o + 2] = from[i]
                to[o + 3] = 255
            }
        }
    }
    CVPixelBufferUnlockBaseAddress(buffer, [])
    guard adaptor.append(buffer, withPresentationTime: CMTime(value: picture, timescale: fps)) else { fatalError("\(writer.error!)") }
    picture += 1
}
input.markAsFinished()
writer.endSession(atSourceTime: CMTime(value: picture, timescale: fps))
let done = DispatchSemaphore(value: 0)
writer.finishWriting { done.signal() }
done.wait()
guard writer.status == .completed else { fatalError("\(String(describing: writer.error))") }
