import Foundation
import AppKit
import CoreImage

// No pairing URL goes to a third-party QR service.
let code = CIFilter(name: "CIQRCodeGenerator")!
code.setValue(FileHandle.standardInput.readDataToEndOfFile(), forKey: "inputMessage")
code.setValue("M", forKey: "inputCorrectionLevel")
let image = code.outputImage!.transformed(by: CGAffineTransform(scaleX: 7, y: 7))
let ctx = CIContext()
guard let bitmap = ctx.createCGImage(image, from: image.extent),
      let png = NSBitmapImageRep(cgImage: bitmap).representation(using: .png, properties: [:])
else { exit(1) }
FileHandle.standardOutput.write(png)
