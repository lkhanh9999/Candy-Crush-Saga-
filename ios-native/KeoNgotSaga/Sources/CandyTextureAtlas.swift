import SpriteKit
import UIKit

/// Pre-renders all candy shapes, special variants, ice tiles, frosting blocks, particles,
/// beams, and combo callouts once into GPU-backed SKTextures so Metal renders the entire
/// board in batched draw calls at a locked 60fps with minimal GPU/CPU load.
final class CandyTextureAtlas {
    static let shared = CandyTextureAtlas()

    private struct CandyKey: Hashable {
        let color: CandyColor
        let special: SpecialType
    }

    private struct TextKey: Hashable {
        let text: String
        let colorHex: UInt32
    }

    private var candyTextures: [CandyKey: SKTexture] = [:]
    private var colorBombTexture: SKTexture?
    private var cellEvenTexture: SKTexture?
    private var cellOddTexture: SKTexture?
    private var ice1Texture: SKTexture?
    private var ice2Texture: SKTexture?
    private var frosting1Texture: SKTexture?
    private var frosting2Texture: SKTexture?
    private var particleCircleTexture: SKTexture?
    private var particleDiamondTexture: SKTexture?
    private var hintRingTexture: SKTexture?
    private var beamTexture: SKTexture?
    private var textTextureCache: [TextKey: SKTexture] = [:]

    private let texSize: CGFloat = 128

    private init() {
        prebakeAll()
    }

    func warmUp() {
        // Accessing shared triggers init() once
    }

    private func makeTexture(from image: UIImage) -> SKTexture {
        let tex = SKTexture(image: image)
        tex.filteringMode = .linear
        tex.usesMipmaps = false
        return tex
    }

    private func prebakeAll() {
        cellEvenTexture = renderCellTexture(isAlt: true)
        cellOddTexture = renderCellTexture(isAlt: false)
        ice1Texture = renderIceTexture(strength: 1)
        ice2Texture = renderIceTexture(strength: 2)
        frosting1Texture = renderFrostingTexture(strength: 1)
        frosting2Texture = renderFrostingTexture(strength: 2)
        colorBombTexture = renderColorBombTexture()
        particleCircleTexture = renderParticleTexture(diamond: false)
        particleDiamondTexture = renderParticleTexture(diamond: true)
        hintRingTexture = renderHintRingTexture()
        beamTexture = renderBeamTexture()

        for color in CandyColor.allCases {
            for special in [SpecialType.none, .stripedH, .stripedV, .wrapped] {
                candyTextures[CandyKey(color: color, special: special)] = renderCandyTexture(color: color, special: special)
            }
        }

        // Pre-bake common Vietnamese combo callouts so mid-cascade pops have zero CoreText spikes
        let callouts: [(String, UInt32)] = [
            ("Ngọt ngào!", 0xFFF3B0),
            ("Tuyệt vời!", 0xFFF3B0),
            ("Xuất sắc!", 0xFFF3B0),
            ("Siêu phẩm!", 0xFFF3B0),
            ("Huyền thoại!", 0xFFF3B0),
            ("Thần kỳ!", 0xFFF3B0),
            ("Siêu nổ cầu vồng!", 0xFFE066),
            ("Bão cầu vồng!", 0xFFE066),
            ("Đại nổ 5×5!", 0xFFD166),
            ("Chữ thập ánh sáng!", 0xFFFFFF),
            ("Tia chữ thập!", 0xFFFFFF),
            ("+320", 0xFFE066),
        ]
        for (text, hex) in callouts {
            _ = textTexture(for: text, colorHex: hex)
        }
    }

    func texture(for color: CandyColor, special: SpecialType) -> SKTexture {
        if special == .colorBomb, let bomb = colorBombTexture {
            return bomb
        }
        return candyTextures[CandyKey(color: color, special: special)] ?? SKTexture()
    }

    func cellTexture(isAlt: Bool) -> SKTexture {
        (isAlt ? cellEvenTexture : cellOddTexture) ?? SKTexture()
    }

    func iceTexture(strength: Int) -> SKTexture? {
        if strength >= 2 { return ice2Texture }
        if strength == 1 { return ice1Texture }
        return nil
    }

    func frostingTexture(strength: Int) -> SKTexture? {
        if strength >= 2 { return frosting2Texture }
        if strength == 1 { return frosting1Texture }
        return nil
    }

    func particleTexture(diamond: Bool) -> SKTexture {
        (diamond ? particleDiamondTexture : particleCircleTexture) ?? SKTexture()
    }

    func hintTexture() -> SKTexture {
        hintRingTexture ?? SKTexture()
    }

    func glowBeamTexture() -> SKTexture {
        beamTexture ?? SKTexture()
    }

    func textTexture(for text: String, colorHex: UInt32) -> SKTexture {
        let key = TextKey(text: text, colorHex: colorHex)
        if let cached = textTextureCache[key] {
            return cached
        }
        // Cap cache growth cleanly to keep memory tiny
        if textTextureCache.count > 120 {
            textTextureCache.removeAll(keepingCapacity: true)
        }
        let font = UIFont.systemFont(ofSize: 44, weight: .heavy)
        let strokeAttrs: [NSAttributedString.Key: Any] = [
            .font: font,
            .foregroundColor: UIColor(hex: colorHex),
            .strokeColor: UIColor(red: 0.1, green: 0.04, blue: 0.14, alpha: 0.92),
            .strokeWidth: -6.0,
        ]
        let nsText = text as NSString
        let measured = nsText.size(withAttributes: strokeAttrs)
        let padX: CGFloat = 14
        let padY: CGFloat = 8
        let imgSize = CGSize(width: ceil(measured.width + padX * 2), height: ceil(measured.height + padY * 2))

        let img = makeImage(imgSize) { _ in
            let rect = CGRect(x: padX, y: padY, width: measured.width, height: measured.height)
            nsText.draw(in: rect, withAttributes: strokeAttrs)
        }
        let tex = makeTexture(from: img)
        textTextureCache[key] = tex
        return tex
    }

    private func makeImage(_ size: CGSize, draw: (CGContext) -> Void) -> UIImage {
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1.0
        format.opaque = false
        let renderer = UIGraphicsImageRenderer(size: size, format: format)
        return renderer.image { ctx in
            draw(ctx.cgContext)
        }
    }

    private func renderBeamTexture() -> SKTexture {
        let w: CGFloat = 64
        let h: CGFloat = 32
        let img = makeImage(CGSize(width: w, height: h)) { ctx in
            let cs = CGColorSpaceCreateDeviceRGB()
            let colors: [CGColor] = [
                UIColor(white: 1.0, alpha: 0.0).cgColor,
                UIColor(white: 1.0, alpha: 0.65).cgColor,
                UIColor(white: 1.0, alpha: 1.0).cgColor,
                UIColor(white: 1.0, alpha: 0.65).cgColor,
                UIColor(white: 1.0, alpha: 0.0).cgColor,
            ]
            if let grad = CGGradient(colorsSpace: cs, colors: colors as CFArray, locations: [0, 0.3, 0.5, 0.7, 1.0]) {
                ctx.drawLinearGradient(grad, start: CGPoint(x: 0, y: 0), end: CGPoint(x: 0, y: h), options: [])
            }
        }
        return makeTexture(from: img)
    }

    private func renderCellTexture(isAlt: Bool) -> SKTexture {
        let s = texSize
        let img = makeImage(CGSize(width: s, height: s)) { ctx in
            let pad = s * 0.045
            let rect = CGRect(x: pad, y: pad, width: s - pad * 2, height: s - pad * 2)
            let path = UIBezierPath(roundedRect: rect, cornerRadius: s * 0.22)
            ctx.addPath(path.cgPath)
            ctx.setFillColor(UIColor(white: 1.0, alpha: isAlt ? 0.11 : 0.055).cgColor)
            ctx.fillPath()

            ctx.addPath(path.cgPath)
            ctx.setStrokeColor(UIColor(white: 1.0, alpha: 0.08).cgColor)
            ctx.setLineWidth(2.0)
            ctx.strokePath()
        }
        return makeTexture(from: img)
    }

    private func renderIceTexture(strength: Int) -> SKTexture {
        let s = texSize
        let img = makeImage(CGSize(width: s, height: s)) { ctx in
            let pad = s * 0.055
            let rect = CGRect(x: pad, y: pad, width: s - pad * 2, height: s - pad * 2)
            let path = UIBezierPath(roundedRect: rect, cornerRadius: s * 0.2)

            ctx.saveGState()
            ctx.addPath(path.cgPath)
            ctx.clip()
            let cs = CGColorSpaceCreateDeviceRGB()
            let colors: [CGColor] = strength >= 2
                ? [
                    UIColor(red: 0.86, green: 0.98, blue: 1.0, alpha: 0.74).cgColor,
                    UIColor(red: 0.38, green: 0.78, blue: 1.0, alpha: 0.56).cgColor,
                    UIColor(red: 0.86, green: 0.98, blue: 1.0, alpha: 0.78).cgColor,
                ]
                : [
                    UIColor(red: 0.73, green: 0.94, blue: 1.0, alpha: 0.44).cgColor,
                    UIColor(red: 0.43, green: 0.81, blue: 1.0, alpha: 0.22).cgColor,
                    UIColor(red: 0.76, green: 0.96, blue: 1.0, alpha: 0.48).cgColor,
                ]
            if let grad = CGGradient(colorsSpace: cs, colors: colors as CFArray, locations: [0, 0.5, 1]) {
                ctx.drawLinearGradient(grad, start: .zero, end: CGPoint(x: s, y: s), options: [])
            }
            ctx.restoreGState()

            ctx.addPath(path.cgPath)
            ctx.setStrokeColor(UIColor(white: 1.0, alpha: strength >= 2 ? 0.92 : 0.72).cgColor)
            ctx.setLineWidth(strength >= 2 ? 5.5 : 3.5)
            ctx.strokePath()

            if strength >= 2 {
                ctx.setStrokeColor(UIColor(white: 1.0, alpha: 0.6).cgColor)
                ctx.setLineWidth(4.0)
                ctx.setLineCap(.round)
                ctx.move(to: CGPoint(x: s * 0.22, y: s * 0.64))
                ctx.addLine(to: CGPoint(x: s * 0.64, y: s * 0.22))
                ctx.strokePath()
            }
        }
        return makeTexture(from: img)
    }

    private func renderFrostingTexture(strength: Int) -> SKTexture {
        let s = texSize
        let img = makeImage(CGSize(width: s, height: s)) { ctx in
            let pad = s * 0.065
            let rect = CGRect(x: pad, y: pad, width: s - pad * 2, height: s - pad * 2)
            let path = UIBezierPath(roundedRect: rect, cornerRadius: s * 0.2)

            ctx.saveGState()
            ctx.translateBy(x: 0, y: s * 0.035)
            ctx.addPath(path.cgPath)
            ctx.setFillColor(UIColor(red: 0.07, green: 0.04, blue: 0.09, alpha: 0.42).cgColor)
            ctx.fillPath()
            ctx.restoreGState()

            ctx.saveGState()
            ctx.addPath(path.cgPath)
            ctx.clip()
            let cs = CGColorSpaceCreateDeviceRGB()
            let colors: [CGColor] = strength >= 2
                ? [UIColor(hex: 0xFFF8EE).cgColor, UIColor(hex: 0xE4D5C2).cgColor, UIColor(hex: 0xBDA58E).cgColor]
                : [UIColor(hex: 0xFFFDF9).cgColor, UIColor(hex: 0xF2E7D8).cgColor, UIColor(hex: 0xD8C5AE).cgColor]
            if let grad = CGGradient(colorsSpace: cs, colors: colors as CFArray, locations: [0, 0.58, 1]) {
                ctx.drawLinearGradient(grad, start: rect.origin, end: CGPoint(x: rect.maxX, y: rect.maxY), options: [])
            }
            ctx.restoreGState()

            ctx.addPath(path.cgPath)
            ctx.setStrokeColor(strength >= 2 ? UIColor(hex: 0x8A6F55).cgColor : UIColor(white: 1.0, alpha: 0.85).cgColor)
            ctx.setLineWidth(4.5)
            ctx.strokePath()

            let ip = s * 0.16
            let innerPath = UIBezierPath(roundedRect: CGRect(x: ip, y: ip, width: s - ip * 2, height: s - ip * 2), cornerRadius: s * 0.12)
            ctx.addPath(innerPath.cgPath)
            ctx.setStrokeColor(UIColor(hex: 0x8A6F55, alpha: strength >= 2 ? 0.45 : 0.3).cgColor)
            ctx.setLineWidth(3.0)
            ctx.strokePath()

            if strength >= 2 {
                ctx.setStrokeColor(UIColor(hex: 0x9E7D60).cgColor)
                ctx.setLineWidth(6.5)
                ctx.setLineCap(.round)
                ctx.move(to: CGPoint(x: s * 0.34, y: s * 0.34))
                ctx.addLine(to: CGPoint(x: s * 0.66, y: s * 0.66))
                ctx.move(to: CGPoint(x: s * 0.66, y: s * 0.34))
                ctx.addLine(to: CGPoint(x: s * 0.34, y: s * 0.66))
                ctx.strokePath()
            } else {
                ctx.setStrokeColor(UIColor(hex: 0x806652, alpha: 0.45).cgColor)
                ctx.setLineWidth(3.0)
                ctx.setLineCap(.round)
                ctx.move(to: CGPoint(x: s * 0.28, y: s * 0.56))
                ctx.addLine(to: CGPoint(x: s * 0.46, y: s * 0.46))
                ctx.addLine(to: CGPoint(x: s * 0.62, y: s * 0.62))
                ctx.strokePath()
            }
        }
        return makeTexture(from: img)
    }

    private func renderColorBombTexture() -> SKTexture {
        let s = texSize
        let r = s * 0.40
        let img = makeImage(CGSize(width: s, height: s)) { ctx in
            ctx.translateBy(x: s / 2, y: s / 2)

            ctx.setFillColor(UIColor(white: 0, alpha: 0.35).cgColor)
            ctx.fillEllipse(in: CGRect(x: -r * 0.92, y: -r * 0.72, width: r * 1.84, height: r * 1.72))

            let circle = UIBezierPath(ovalIn: CGRect(x: -r * 0.88, y: -r * 0.88, width: r * 1.76, height: r * 1.76))
            ctx.saveGState()
            ctx.addPath(circle.cgPath)
            ctx.clip()
            let cs = CGColorSpaceCreateDeviceRGB()
            let colors = [UIColor(hex: 0x6B4E6E).cgColor, UIColor(hex: 0x2C182D).cgColor, UIColor(hex: 0x120814).cgColor]
            if let grad = CGGradient(colorsSpace: cs, colors: colors as CFArray, locations: [0, 0.55, 1]) {
                ctx.drawRadialGradient(
                    grad,
                    startCenter: CGPoint(x: -r * 0.28, y: -r * 0.3), startRadius: r * 0.08,
                    endCenter: .zero, endRadius: r * 0.95,
                    options: [.drawsAfterEndLocation]
                )
            }
            ctx.restoreGState()

            ctx.addPath(circle.cgPath)
            ctx.setStrokeColor(UIColor(red: 1.0, green: 0.94, blue: 0.78, alpha: 0.75).cgColor)
            ctx.setLineWidth(4.0)
            ctx.strokePath()

            let ringColors: [CandyColor] = [.strawberry, .orange, .lemon, .mint, .blueberry, .plum]
            for (idx, col) in ringColors.enumerated() {
                let ang = CGFloat(idx) * (.pi * 2.0 / CGFloat(ringColors.count))
                let dist = r * 0.5
                let px = cos(ang) * dist
                let py = sin(ang) * dist
                let dotRect = CGRect(x: px - r * 0.19, y: py - r * 0.19, width: r * 0.38, height: r * 0.38)
                ctx.setFillColor(UIColor(hex: col.lightHex).cgColor)
                ctx.fillEllipse(in: dotRect)
                ctx.setStrokeColor(UIColor(hex: col.primaryHex).cgColor)
                ctx.setLineWidth(2.4)
                ctx.strokeEllipse(in: dotRect)
            }

            ctx.setFillColor(UIColor.white.cgColor)
            ctx.fillEllipse(in: CGRect(x: -r * 0.24, y: -r * 0.24, width: r * 0.48, height: r * 0.48))
        }
        return makeTexture(from: img)
    }

    private func candyPath(for color: CandyColor, radius r: CGFloat) -> UIBezierPath {
        let path = UIBezierPath()
        switch color {
        case .strawberry:
            path.move(to: CGPoint(x: 0, y: r * 0.96))
            path.addCurve(to: CGPoint(x: -r * 0.32, y: -r * 0.72), controlPoint1: CGPoint(x: -r * 0.98, y: r * 0.36), controlPoint2: CGPoint(x: -r * 0.96, y: -r * 0.72))
            path.addQuadCurve(to: CGPoint(x: 0, y: -r * 0.64), controlPoint: CGPoint(x: 0, y: -r * 0.72))
            path.addQuadCurve(to: CGPoint(x: r * 0.32, y: -r * 0.72), controlPoint: CGPoint(x: 0, y: -r * 0.72))
            path.addCurve(to: CGPoint(x: 0, y: r * 0.96), controlPoint1: CGPoint(x: r * 0.96, y: -r * 0.72), controlPoint2: CGPoint(x: r * 0.98, y: r * 0.36))
            path.close()
        case .orange:
            let s = r * 0.82
            return UIBezierPath(roundedRect: CGRect(x: -s, y: -s, width: s * 2, height: s * 2), cornerRadius: s * 0.52)
        case .mint:
            path.move(to: CGPoint(x: 0, y: -r * 0.94))
            path.addQuadCurve(to: CGPoint(x: r * 0.88, y: 0), controlPoint: CGPoint(x: r * 0.86, y: -r * 0.45))
            path.addQuadCurve(to: CGPoint(x: 0, y: r * 0.94), controlPoint: CGPoint(x: r * 0.86, y: r * 0.48))
            path.addQuadCurve(to: CGPoint(x: -r * 0.88, y: 0), controlPoint: CGPoint(x: -r * 0.86, y: r * 0.48))
            path.addQuadCurve(to: CGPoint(x: 0, y: -r * 0.94), controlPoint: CGPoint(x: -r * 0.86, y: -r * 0.45))
            path.close()
        case .blueberry:
            path.move(to: CGPoint(x: 0, y: -r * 0.98))
            path.addCurve(to: CGPoint(x: r * 0.82, y: r * 0.52), controlPoint1: CGPoint(x: r * 0.52, y: -r * 0.36), controlPoint2: CGPoint(x: r * 0.92, y: r * 0.14))
            path.addArc(withCenter: CGPoint(x: 0, y: r * 0.24), radius: r * 0.8, startAngle: 0.26, endAngle: .pi - 0.26, clockwise: true)
            path.addCurve(to: CGPoint(x: 0, y: -r * 0.98), controlPoint1: CGPoint(x: -r * 0.92, y: r * 0.14), controlPoint2: CGPoint(x: -r * 0.52, y: -r * 0.36))
            path.close()
        case .plum:
            for i in 0..<6 {
                let a = (.pi / 3.0) * CGFloat(i) - (.pi / 6.0)
                let pt = CGPoint(x: cos(a) * r * 0.9, y: sin(a) * r * 0.9)
                if i == 0 { path.move(to: pt) } else { path.addLine(to: pt) }
            }
            path.close()
        case .lemon:
            let spikes = 5
            let outer = r * 0.94
            let inner = r * 0.58
            for i in 0..<(spikes * 2) {
                let rad = (i % 2 == 0) ? outer : inner
                let a = (.pi / CGFloat(spikes)) * CGFloat(i) - (.pi / 2.0)
                let pt = CGPoint(x: cos(a) * rad, y: sin(a) * rad)
                if i == 0 { path.move(to: pt) } else { path.addLine(to: pt) }
            }
            path.close()
        }
        return path
    }

    private func renderCandyTexture(color: CandyColor, special: SpecialType) -> SKTexture {
        let s = texSize
        let r = s * 0.40
        let img = makeImage(CGSize(width: s, height: s)) { ctx in
            ctx.translateBy(x: s / 2, y: s / 2)

            if special == .wrapped {
                let wrapRect = CGRect(x: -r * 0.98, y: -r * 0.98, width: r * 1.96, height: r * 1.96)
                let wrapPath = UIBezierPath(roundedRect: wrapRect, cornerRadius: r * 0.34)
                ctx.addPath(wrapPath.cgPath)
                ctx.setFillColor(UIColor(hex: color.primaryHex, alpha: 0.45).cgColor)
                ctx.fillPath()
                ctx.addPath(wrapPath.cgPath)
                ctx.setStrokeColor(UIColor(white: 1.0, alpha: 0.9).cgColor)
                ctx.setLineWidth(4.5)
                ctx.strokePath()
            }

            ctx.saveGState()
            ctx.translateBy(x: 0, y: r * 0.11)
            let shadowPath = candyPath(for: color, radius: r * 0.97)
            ctx.addPath(shadowPath.cgPath)
            ctx.setFillColor(UIColor(red: 0.05, green: 0.02, blue: 0.08, alpha: 0.32).cgColor)
            ctx.fillPath()
            ctx.restoreGState()

            let bodyPath = candyPath(for: color, radius: r)
            ctx.saveGState()
            ctx.addPath(bodyPath.cgPath)
            ctx.clip()
            let cs = CGColorSpaceCreateDeviceRGB()
            let gradColors = [
                UIColor(hex: color.lightHex).cgColor,
                UIColor(hex: color.primaryHex).cgColor,
                UIColor(hex: color.darkHex).cgColor,
            ]
            if let grad = CGGradient(colorsSpace: cs, colors: gradColors as CFArray, locations: [0, 0.45, 1]) {
                ctx.drawRadialGradient(
                    grad,
                    startCenter: CGPoint(x: -r * 0.32, y: -r * 0.35), startRadius: r * 0.06,
                    endCenter: CGPoint(x: 0, y: r * 0.08), endRadius: r * 1.15,
                    options: [.drawsAfterEndLocation]
                )
            }

            if special == .stripedH || special == .stripedV {
                ctx.setFillColor(UIColor(white: 1.0, alpha: 0.84).cgColor)
                for i in 0..<3 {
                    let offset = CGFloat(i - 1) * r * 0.44
                    if special == .stripedH {
                        ctx.fill(CGRect(x: -r * 1.1, y: offset - r * 0.1, width: r * 2.2, height: r * 0.2))
                    } else {
                        ctx.fill(CGRect(x: offset - r * 0.1, y: -r * 1.1, width: r * 0.2, height: r * 2.2))
                    }
                }
            }

            ctx.saveGState()
            ctx.translateBy(x: -r * 0.28, y: -r * 0.36)
            ctx.rotate(by: -0.55)
            ctx.setFillColor(UIColor(white: 1.0, alpha: 0.56).cgColor)
            ctx.fillEllipse(in: CGRect(x: -r * 0.36, y: -r * 0.19, width: r * 0.72, height: r * 0.38))
            ctx.restoreGState()

            ctx.setFillColor(UIColor(white: 1.0, alpha: 0.65).cgColor)
            ctx.fillEllipse(in: CGRect(x: r * 0.14, y: -r * 0.50, width: r * 0.16, height: r * 0.16))
            ctx.restoreGState()

            ctx.addPath(bodyPath.cgPath)
            ctx.setStrokeColor(UIColor(white: 1.0, alpha: 0.46).cgColor)
            ctx.setLineWidth(3.0)
            ctx.strokePath()

            if color == .strawberry {
                let crown = UIBezierPath()
                crown.move(to: CGPoint(x: -r * 0.34, y: -r * 0.62))
                crown.addLine(to: CGPoint(x: -r * 0.16, y: -r * 0.88))
                crown.addLine(to: CGPoint(x: 0, y: -r * 0.72))
                crown.addLine(to: CGPoint(x: r * 0.16, y: -r * 0.88))
                crown.addLine(to: CGPoint(x: r * 0.34, y: -r * 0.62))
                crown.close()
                ctx.addPath(crown.cgPath)
                ctx.setFillColor(UIColor(hex: 0xFCD34D).cgColor)
                ctx.fillPath()
                ctx.addPath(crown.cgPath)
                ctx.setStrokeColor(UIColor(hex: 0x92400E).cgColor)
                ctx.setLineWidth(1.8)
                ctx.strokePath()
            }

            if special == .stripedH || special == .stripedV {
                ctx.setFillColor(UIColor.white.cgColor)
                ctx.setStrokeColor(UIColor(hex: color.darkHex).cgColor)
                ctx.setLineWidth(2.0)
                let drawArrow = { (p1: CGPoint, p2: CGPoint, p3: CGPoint) in
                    let p = UIBezierPath()
                    p.move(to: p1); p.addLine(to: p2); p.addLine(to: p3); p.close()
                    ctx.addPath(p.cgPath); ctx.fillPath()
                    ctx.addPath(p.cgPath); ctx.strokePath()
                }
                if special == .stripedH {
                    drawArrow(CGPoint(x: -r * 0.96, y: 0), CGPoint(x: -r * 0.66, y: -r * 0.22), CGPoint(x: -r * 0.66, y: r * 0.22))
                    drawArrow(CGPoint(x: r * 0.96, y: 0), CGPoint(x: r * 0.66, y: -r * 0.22), CGPoint(x: r * 0.66, y: r * 0.22))
                } else {
                    drawArrow(CGPoint(x: 0, y: -r * 0.96), CGPoint(x: -r * 0.22, y: -r * 0.66), CGPoint(x: r * 0.22, y: -r * 0.66))
                    drawArrow(CGPoint(x: 0, y: r * 0.96), CGPoint(x: -r * 0.22, y: r * 0.66), CGPoint(x: r * 0.22, y: r * 0.66))
                }
            }

            if special == .wrapped {
                ctx.setStrokeColor(UIColor(white: 1.0, alpha: 0.86).cgColor)
                ctx.setLineWidth(5.5)
                ctx.setLineCap(.round)
                ctx.move(to: CGPoint(x: -r * 0.52, y: -r * 0.52))
                ctx.addLine(to: CGPoint(x: r * 0.52, y: r * 0.52))
                ctx.move(to: CGPoint(x: r * 0.52, y: -r * 0.52))
                ctx.addLine(to: CGPoint(x: -r * 0.52, y: r * 0.52))
                ctx.strokePath()
            }
        }
        return makeTexture(from: img)
    }

    private func renderParticleTexture(diamond: Bool) -> SKTexture {
        let s: CGFloat = 24
        let img = makeImage(CGSize(width: s, height: s)) { ctx in
            ctx.setFillColor(UIColor.white.cgColor)
            if diamond {
                ctx.translateBy(x: s / 2, y: s / 2)
                ctx.rotate(by: .pi / 4)
                ctx.fill(CGRect(x: -7, y: -7, width: 14, height: 14))
            } else {
                ctx.fillEllipse(in: CGRect(x: 3, y: 3, width: s - 6, height: s - 6))
            }
        }
        return makeTexture(from: img)
    }

    private func renderHintRingTexture() -> SKTexture {
        let s: CGFloat = 128
        let img = makeImage(CGSize(width: s, height: s)) { ctx in
            let rect = CGRect(x: 8, y: 8, width: s - 16, height: s - 16)
            ctx.setFillColor(UIColor(red: 1.0, green: 0.93, blue: 0.55, alpha: 0.22).cgColor)
            ctx.fillEllipse(in: rect)
            ctx.setStrokeColor(UIColor(red: 1.0, green: 0.95, blue: 0.65, alpha: 0.95).cgColor)
            ctx.setLineWidth(6.0)
            ctx.strokeEllipse(in: rect)
        }
        return makeTexture(from: img)
    }
}
