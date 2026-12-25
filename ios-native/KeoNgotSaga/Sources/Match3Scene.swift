import SpriteKit
import SwiftUI
import UIKit

/// Native Metal-backed SpriteKit Match-3 board controller locked at 60fps.
/// Optimized for zero-jank frame pacing on iPhone 11 Pro Max (iOS 16.6.1):
/// - No SKCropNode offscreen stencil pass
/// - Opaque Metal drawable (no per-frame alpha blending over wallpaper)
/// - Pre-baked GPU textures including combo callout text sprites (no SKLabelNode rasterization spikes)
/// - Pooled particle/ring/beam/float sprite nodes (zero heap churn mid-cascade)
/// - Packed integer cell keys everywhere (zero String allocations during match solving & hints)
final class Match3Scene: SKScene {
    var onSnapshot: ((GameSnapshot) -> Void)?

    private struct CellState {
        var active: Bool
        var ice: Int
        var frosting: Int
    }

    private final class TileNode {
        var color: CandyColor
        var special: SpecialType
        var row: Int
        var col: Int
        let sprite: SKSpriteNode

        init(color: CandyColor, special: SpecialType, row: Int, col: Int, size: CGFloat) {
            self.color = color
            self.special = special
            self.row = row
            self.col = col
            let tex = CandyTextureAtlas.shared.texture(for: color, special: special)
            self.sprite = SKSpriteNode(texture: tex, size: CGSize(width: size, height: size))
            self.sprite.zPosition = 20
        }

        func refreshTexture() {
            sprite.texture = CandyTextureAtlas.shared.texture(for: color, special: special)
        }
    }

    private struct MatchGroup {
        let cells: [(r: Int, c: Int)]
        let color: CandyColor
        let specialToSpawn: SpecialType
        let spawnR: Int
        let spawnC: Int
    }

    private var level: LevelDef = LevelRepository.level(1)
    private var cells: [[CellState]] = []
    private var grid: [[TileNode?]] = []
    private var iceSprites: [[SKSpriteNode?]] = []
    private var frostingSprites: [[SKSpriteNode?]] = []
    private var bgSprites: [[SKSpriteNode?]] = []

    private let boardNode = SKNode()
    private let bgLayer = SKNode()
    private let tileLayer = SKNode()
    private let hintLayer = SKNode()
    private let fxLayer = SKNode()

    private var hintRingA: SKSpriteNode?
    private var hintRingB: SKSpriteNode?
    private var selectRing: SKSpriteNode?

    // Zero-allocation FX node pools
    private var particlePool: [SKSpriteNode] = []
    private var ringPool: [SKSpriteNode] = []
    private var beamPool: [SKSpriteNode] = []
    private var floatPool: [SKSpriteNode] = []
    private var activeParticleCount = 0
    private let maxActiveParticles = 72

    // Metrics
    private var score = 0
    private var movesLeft = 20
    private var iceRemaining = 0
    private var iceInitial = 0
    private var frostingRemaining = 0
    private var frostingInitial = 0
    private var colorCollected: [CandyColor: Int] = [:]
    private var combo = 0
    private var status: RoundStatus = .playing
    private var shuffling = false
    private var message: String?

    // Geometry
    private var cellSize: CGFloat = 44
    private var boardOrigin = CGPoint.zero

    // Interaction
    private var selected: (r: Int, c: Int)?
    private var dragStartCell: (r: Int, c: Int)?
    private var dragStartPoint = CGPoint.zero
    private var isDragging = false

    // Hints & Loop State
    private var busy = false
    private var currentHint: HintMove?
    private var hintActive = false
    private var idleTimer: TimeInterval = 0
    private var lastUpdateTime: TimeInterval = 0

    // Reusable buffers to minimize heap churn in hot loops
    private var cellKeySet = Set<Int>(minimumCapacity: 64)

    private let haptics = UIImpactFeedbackGenerator(style: .light)

    // Smooth reusable timing curves (Float -> Float)
    private static let easeOutCubic: (Float) -> Float = { t in
        let inv = 1.0 - t
        return 1.0 - inv * inv * inv
    }

    private static let easeInQuad: (Float) -> Float = { t in
        t * t
    }

    private static let easeInOutCubic: (Float) -> Float = { t in
        if t < 0.5 {
            return 4.0 * t * t * t
        }
        let u = -2.0 * t + 2.0
        return 1.0 - (u * u * u) * 0.5
    }

    @inline(__always)
    private func pack(_ r: Int, _ c: Int) -> Int {
        (r << 4) | c
    }

    @inline(__always)
    private func unpackR(_ k: Int) -> Int {
        k >> 4
    }

    @inline(__always)
    private func unpackC(_ k: Int) -> Int {
        k & 0xF
    }

    override func didMove(to view: SKView) {
        CandyTextureAtlas.shared.warmUp()
        let world = LevelRepository.world(for: level.id)
        backgroundColor = UIColor(
            red: CGFloat(world.boardTintRed * 0.72),
            green: CGFloat(world.boardTintGreen * 0.72),
            blue: CGFloat(world.boardTintBlue * 0.72),
            alpha: 1.0
        )
        anchorPoint = CGPoint(x: 0, y: 0)
        scaleMode = .resizeFill

        // Locked smooth 60fps Metal rendering with zero offscreen transparency compositing
        view.allowsTransparency = false
        view.ignoresSiblingOrder = true
        view.shouldCullNonVisibleNodes = true
        view.preferredFramesPerSecond = 60

        if boardNode.parent == nil {
            addChild(boardNode)
            boardNode.addChild(bgLayer)
            boardNode.addChild(tileLayer)
            boardNode.addChild(hintLayer)
            boardNode.addChild(fxLayer)
            prewarmPools()
        }
        haptics.prepare()
        layoutBoard()
    }

    override func didChangeSize(_ oldSize: CGSize) {
        super.didChangeSize(oldSize)
        guard oldSize != size else { return }
        layoutBoard()
    }

    private func prewarmPools() {
        guard particlePool.isEmpty else { return }
        let pTex = CandyTextureAtlas.shared.particleTexture(diamond: false)
        for _ in 0..<48 {
            let n = SKSpriteNode(texture: pTex, size: CGSize(width: 8, height: 8))
            n.zPosition = 40
            particlePool.append(n)
        }
        let rTex = CandyTextureAtlas.shared.hintTexture()
        for _ in 0..<18 {
            let n = SKSpriteNode(texture: rTex, size: CGSize(width: 14, height: 14))
            n.zPosition = 35
            ringPool.append(n)
        }
        let bTex = CandyTextureAtlas.shared.glowBeamTexture()
        for _ in 0..<12 {
            let n = SKSpriteNode(texture: bTex, size: CGSize(width: 100, height: 12))
            n.zPosition = 38
            n.blendMode = .add
            beamPool.append(n)
        }
        for _ in 0..<10 {
            let n = SKSpriteNode()
            n.zPosition = 45
            floatPool.append(n)
        }
    }

    private func recycleNode(_ node: SKSpriteNode, into pool: inout [SKSpriteNode]) {
        node.removeAllActions()
        node.removeFromParent()
        node.alpha = 1.0
        node.setScale(1.0)
        node.zRotation = 0
        if pool.count < 80 {
            pool.append(node)
        }
    }

    private func layoutBoard() {
        guard size.width > 20, size.height > 20 else { return }
        let pad: CGFloat = 8
        let availW = size.width - pad * 2
        let availH = size.height - pad * 2
        cellSize = floor(min(availW / CGFloat(level.cols), availH / CGFloat(level.rows)))
        let bw = cellSize * CGFloat(level.cols)
        let bh = cellSize * CGFloat(level.rows)
        boardOrigin = CGPoint(x: floor((size.width - bw) / 2), y: floor((size.height - bh) / 2))

        for r in 0..<level.rows {
            for c in 0..<level.cols {
                let pt = cellCenter(r: r, c: c)
                if let bg = bgSprites[safe: r]?[safe: c] ?? nil {
                    bg.size = CGSize(width: cellSize, height: cellSize)
                    bg.position = pt
                }
                if let ice = iceSprites[safe: r]?[safe: c] ?? nil {
                    ice.size = CGSize(width: cellSize, height: cellSize)
                    ice.position = pt
                }
                if let frost = frostingSprites[safe: r]?[safe: c] ?? nil {
                    frost.size = CGSize(width: cellSize, height: cellSize)
                    frost.position = pt
                }
                if let tile = grid[safe: r]?[safe: c] ?? nil {
                    tile.sprite.size = CGSize(width: cellSize, height: cellSize)
                    if !tile.sprite.hasActions() {
                        tile.sprite.position = pt
                    }
                }
            }
        }
    }

    @inline(__always)
    private func cellCenter(r: Int, c: Int) -> CGPoint {
        CGPoint(
            x: boardOrigin.x + (CGFloat(c) + 0.5) * cellSize,
            y: boardOrigin.y + (CGFloat(level.rows - 1 - r) + 0.5) * cellSize
        )
    }

    private func pointToCell(_ pt: CGPoint) -> (r: Int, c: Int)? {
        guard cellSize > 0 else { return nil }
        let c = Int(floor((pt.x - boardOrigin.x) / cellSize))
        let rFromBottom = Int(floor((pt.y - boardOrigin.y) / cellSize))
        let r = level.rows - 1 - rFromBottom
        guard r >= 0, c >= 0, r < level.rows, c < level.cols else { return nil }
        guard cells[r][c].active, cells[r][c].frosting == 0, grid[r][c] != nil else { return nil }
        return (r, c)
    }

    func loadLevel(_ newLevel: LevelDef) {
        CandyTextureAtlas.shared.warmUp()
        removeAllActions()
        bgLayer.removeAllChildren()
        tileLayer.removeAllChildren()
        clearFXLayer()
        clearHintVisuals()
        clearSelectionVisual()

        level = newLevel
        let world = LevelRepository.world(for: newLevel.id)
        backgroundColor = UIColor(
            red: CGFloat(world.boardTintRed * 0.72),
            green: CGFloat(world.boardTintGreen * 0.72),
            blue: CGFloat(world.boardTintBlue * 0.72),
            alpha: 1.0
        )

        score = 0
        movesLeft = newLevel.moves
        combo = 0
        status = .playing
        shuffling = false
        message = nil
        selected = nil
        isDragging = false
        busy = false
        idleTimer = 0
        currentHint = nil
        hintActive = false
        colorCollected = [:]

        iceInitial = 0
        frostingInitial = 0

        cells = (0..<newLevel.rows).map { r in
            (0..<newLevel.cols).map { c in
                let active = newLevel.layoutMask[r][c] == 1
                let frost = active ? newLevel.frostingMap[r][c] : 0
                let ice = (active && frost == 0) ? newLevel.iceMap[r][c] : 0
                if ice > 0 { iceInitial += 1 }
                if frost > 0 { frostingInitial += 1 }
                return CellState(active: active, ice: ice, frosting: frost)
            }
        }
        iceRemaining = iceInitial
        frostingRemaining = frostingInitial

        bgSprites = Array(repeating: Array(repeating: nil, count: newLevel.cols), count: newLevel.rows)
        iceSprites = Array(repeating: Array(repeating: nil, count: newLevel.cols), count: newLevel.rows)
        frostingSprites = Array(repeating: Array(repeating: nil, count: newLevel.cols), count: newLevel.rows)
        grid = Array(repeating: Array(repeating: nil, count: newLevel.cols), count: newLevel.rows)

        layoutBoard()
        buildStaticCellNodes()
        generateInitialBoard()
        view?.preferredFramesPerSecond = 60
        emitSnapshot()
    }

    private func clearFXLayer() {
        for child in fxLayer.children {
            child.removeAllActions()
            child.removeFromParent()
        }
        activeParticleCount = 0
    }

    private func buildStaticCellNodes() {
        for r in 0..<level.rows {
            for c in 0..<level.cols {
                let cell = cells[r][c]
                guard cell.active else { continue }
                let pt = cellCenter(r: r, c: c)
                let bg = SKSpriteNode(
                    texture: CandyTextureAtlas.shared.cellTexture(isAlt: (r + c) % 2 == 0),
                    size: CGSize(width: cellSize, height: cellSize)
                )
                bg.position = pt
                bg.zPosition = 2
                bgLayer.addChild(bg)
                bgSprites[r][c] = bg

                if cell.ice > 0, let tex = CandyTextureAtlas.shared.iceTexture(strength: cell.ice) {
                    let iceNode = SKSpriteNode(texture: tex, size: CGSize(width: cellSize, height: cellSize))
                    iceNode.position = pt
                    iceNode.zPosition = 10
                    bgLayer.addChild(iceNode)
                    iceSprites[r][c] = iceNode
                }

                if cell.frosting > 0, let tex = CandyTextureAtlas.shared.frostingTexture(strength: cell.frosting) {
                    let fNode = SKSpriteNode(texture: tex, size: CGSize(width: cellSize, height: cellSize))
                    fNode.position = pt
                    fNode.zPosition = 25
                    tileLayer.addChild(fNode)
                    frostingSprites[r][c] = fNode
                }
            }
        }
    }

    @inline(__always)
    private func randomColor() -> CandyColor {
        CandyColor(rawValue: Int.random(in: 0..<level.colors)) ?? .strawberry
    }

    private func clearExistingTiles() {
        for r in 0..<level.rows {
            for c in 0..<level.cols {
                if let t = grid[r][c] {
                    t.sprite.removeAllActions()
                    t.sprite.removeFromParent()
                    grid[r][c] = nil
                }
            }
        }
    }

    private func generateInitialBoard() {
        clearExistingTiles()

        var colorsGrid = Array(repeating: Array(repeating: CandyColor.strawberry, count: level.cols), count: level.rows)
        var found = false

        for _ in 0..<15 {
            for r in 0..<level.rows {
                for c in 0..<level.cols {
                    let cell = cells[r][c]
                    if !cell.active || cell.frosting > 0 { continue }
                    var forbiddenMask = 0
                    if c >= 2, colorsGrid[r][c - 1] == colorsGrid[r][c - 2] {
                        forbiddenMask |= (1 << colorsGrid[r][c - 1].rawValue)
                    }
                    if r >= 2, colorsGrid[r - 1][c] == colorsGrid[r - 2][c] {
                        forbiddenMask |= (1 << colorsGrid[r - 1][c].rawValue)
                    }
                    var picked = Int.random(in: 0..<level.colors)
                    if (forbiddenMask & (1 << picked)) != 0 {
                        for k in 0..<level.colors where (forbiddenMask & (1 << k)) == 0 {
                            picked = k
                            break
                        }
                    }
                    colorsGrid[r][c] = CandyColor(rawValue: picked) ?? .strawberry
                }
            }
            if hasAnyQuickMove(in: colorsGrid) {
                found = true
                break
            }
        }

        // Only allocate SKSpriteNodes once for the final valid layout
        for r in 0..<level.rows {
            for c in 0..<level.cols {
                let cell = cells[r][c]
                guard cell.active && cell.frosting == 0 else {
                    grid[r][c] = nil
                    continue
                }
                let tile = TileNode(color: colorsGrid[r][c], special: .none, row: r, col: c, size: cellSize)
                let target = cellCenter(r: r, c: c)
                tile.sprite.position = CGPoint(x: target.x, y: target.y + cellSize * (1.2 + CGFloat(level.rows - r) * 0.1))
                tile.sprite.alpha = 0.0
                tileLayer.addChild(tile.sprite)
                grid[r][c] = tile

                let delay = Double(level.rows - r) * 0.014 + Double(c) * 0.006
                let move = SKAction.move(to: target, duration: 0.28)
                move.timingFunction = Self.easeOutCubic
                let fade = SKAction.fadeIn(withDuration: 0.12)
                tile.sprite.run(SKAction.sequence([SKAction.wait(forDuration: delay), SKAction.group([move, fade])]))
            }
        }
        currentHint = found ? findBestHint() : findBestHint()
    }

    private func hasAnyQuickMove(in cGrid: [[CandyColor]]) -> Bool {
        func wouldMatch(_ r: Int, _ c: Int, _ col: CandyColor) -> Bool {
            var h = 1
            var cc = c - 1
            while cc >= 0 && cells[r][cc].active && cells[r][cc].frosting == 0 && cGrid[r][cc] == col { h += 1; cc -= 1 }
            cc = c + 1
            while cc < level.cols && cells[r][cc].active && cells[r][cc].frosting == 0 && cGrid[r][cc] == col { h += 1; cc += 1 }
            if h >= 3 { return true }

            var v = 1
            var rr = r - 1
            while rr >= 0 && cells[rr][c].active && cells[rr][c].frosting == 0 && cGrid[rr][c] == col { v += 1; rr -= 1 }
            rr = r + 1
            while rr < level.rows && cells[rr][c].active && cells[rr][c].frosting == 0 && cGrid[rr][c] == col { v += 1; rr += 1 }
            return v >= 3
        }

        var g = cGrid
        for r in 0..<level.rows {
            for c in 0..<level.cols {
                guard cells[r][c].active && cells[r][c].frosting == 0 else { continue }
                if c + 1 < level.cols && cells[r][c + 1].active && cells[r][c + 1].frosting == 0 {
                    let a = g[r][c], b = g[r][c + 1]
                    if a != b {
                        g[r][c] = b; g[r][c + 1] = a
                        let ok = wouldMatch(r, c, b) || wouldMatch(r, c + 1, a)
                        g[r][c] = a; g[r][c + 1] = b
                        if ok { return true }
                    }
                }
                if r + 1 < level.rows && cells[r + 1][c].active && cells[r + 1][c].frosting == 0 {
                    let a = g[r][c], b = g[r + 1][c]
                    if a != b {
                        g[r][c] = b; g[r + 1][c] = a
                        let ok = wouldMatch(r, c, b) || wouldMatch(r + 1, c, a)
                        g[r][c] = a; g[r + 1][c] = b
                        if ok { return true }
                    }
                }
            }
        }
        return false
    }

    // MARK: - Touch Handling

    override func touchesBegan(_ touches: Set<UITouch>, with event: UIEvent?) {
        NativeAudioEngine.shared.ensureRunningAndPlayMusic()
        guard status == .playing, !busy, let touch = touches.first else { return }
        let pt = touch.location(in: self)
        guard let cell = pointToCell(pt) else {
            selected = nil
            clearSelectionVisual()
            return
        }

        dragStartCell = cell
        dragStartPoint = pt
        isDragging = true

        if let sel = selected {
            let dr = abs(sel.r - cell.r)
            let dc = abs(sel.c - cell.c)
            if dr + dc == 1 {
                selected = nil
                clearSelectionVisual()
                isDragging = false
                attemptSwap(r1: sel.r, c1: sel.c, r2: cell.r, c2: cell.c)
                return
            } else if dr == 0 && dc == 0 {
                selected = nil
                clearSelectionVisual()
                return
            }
        }

        selected = cell
        showSelectionVisual(at: cell)
        NativeAudioEngine.shared.sfxSelect()
    }

    override func touchesMoved(_ touches: Set<UITouch>, with event: UIEvent?) {
        guard isDragging, let start = dragStartCell, !busy, status == .playing, let touch = touches.first else { return }
        let pt = touch.location(in: self)
        let dx = pt.x - dragStartPoint.x
        let dy = pt.y - dragStartPoint.y
        let threshold = max(14, cellSize * 0.28)
        guard hypot(dx, dy) >= threshold else { return }

        var tr = start.r
        var tc = start.c
        if abs(dx) > abs(dy) {
            tc += dx > 0 ? 1 : -1
        } else {
            tr += dy > 0 ? -1 : 1
        }

        isDragging = false
        selected = nil
        clearSelectionVisual()

        if tr >= 0, tc >= 0, tr < level.rows, tc < level.cols,
           cells[tr][tc].active, cells[tr][tc].frosting == 0, grid[tr][tc] != nil {
            attemptSwap(r1: start.r, c1: start.c, r2: tr, c2: tc)
        }
    }

    override func touchesEnded(_ touches: Set<UITouch>, with event: UIEvent?) {
        isDragging = false
        dragStartCell = nil
    }

    override func touchesCancelled(_ touches: Set<UITouch>, with event: UIEvent?) {
        isDragging = false
        dragStartCell = nil
    }

    // MARK: - Hint & Shuffle

    func triggerHint() {
        NativeAudioEngine.shared.ensureRunningAndPlayMusic()
        guard status == .playing, !busy else { return }
        if let hint = findBestHint() {
            currentHint = hint
            hintActive = true
            idleTimer = 5.0
            showHintVisuals(hint)
            NativeAudioEngine.shared.sfxHint()
            emitSnapshot()
        } else {
            shuffleBoard()
        }
    }

    func shuffleBoard() {
        guard status == .playing, !busy else { return }
        var coords: [(r: Int, c: Int)] = []
        var tiles: [TileNode] = []
        coords.reserveCapacity(64)
        tiles.reserveCapacity(64)

        for r in 0..<level.rows {
            for c in 0..<level.cols {
                if let t = grid[r][c], cells[r][c].active, cells[r][c].frosting == 0 {
                    coords.append((r, c))
                    tiles.append(t)
                }
            }
        }
        guard tiles.count >= 3 else { return }

        shuffling = true
        message = "Xáo trộn bàn kẹo!"
        clearHintVisuals()
        clearSelectionVisual()
        hintActive = false
        idleTimer = 0
        NativeAudioEngine.shared.sfxShuffle()

        var found = false
        for _ in 0..<25 {
            tiles.shuffle()
            for (idx, coord) in coords.enumerated() {
                let t = tiles[idx]
                t.row = coord.r
                t.col = coord.c
                grid[coord.r][coord.c] = t
            }
            if findMatchGroups().isEmpty && findBestHint() != nil {
                found = true
                break
            }
        }

        if !found {
            for r in 0..<level.rows {
                for c in 0..<level.cols {
                    if let t = grid[r][c], t.special == .none {
                        t.color = randomColor()
                        t.refreshTexture()
                    }
                }
            }
            outer: for r in 0..<level.rows {
                for c in 0..<max(0, level.cols - 3) {
                    if let a = grid[r][c], let b = grid[r][c + 1], let d = grid[r][c + 3],
                       a.special == .none, b.special == .none, d.special == .none {
                        b.color = a.color
                        d.color = a.color
                        b.refreshTexture()
                        d.refreshTexture()
                        break outer
                    }
                }
            }
        }

        for (idx, coord) in coords.enumerated() {
            let act = SKAction.move(to: cellCenter(r: coord.r, c: coord.c), duration: 0.28)
            act.timingFunction = Self.easeInOutCubic
            tiles[idx].sprite.run(act)
        }

        currentHint = findBestHint()
        emitSnapshot()

        run(SKAction.sequence([
            SKAction.wait(forDuration: 0.52),
            SKAction.run { [weak self] in
                self?.shuffling = false
                self?.message = nil
                self?.emitSnapshot()
            }
        ]))
    }

    // MARK: - Swap & Match Resolution

    private func attemptSwap(r1: Int, c1: Int, r2: Int, c2: Int) {
        guard let a = grid[r1][c1], let b = grid[r2][c2] else { return }
        busy = true
        hintActive = false
        idleTimer = 0
        clearHintVisuals()
        NativeAudioEngine.shared.sfxSwap()

        grid[r1][c1] = b
        grid[r2][c2] = a
        a.row = r2; a.col = c2
        b.row = r1; b.col = c1

        let moveA = SKAction.move(to: cellCenter(r: r2, c: c2), duration: 0.14)
        let moveB = SKAction.move(to: cellCenter(r: r1, c: c1), duration: 0.14)
        moveA.timingFunction = Self.easeOutCubic
        moveB.timingFunction = Self.easeOutCubic
        a.sprite.run(moveA)
        b.sprite.run(moveB) { [weak self] in
            self?.finishSwap(r1: r1, c1: c1, r2: r2, c2: c2, tileA: a, tileB: b)
        }
    }

    private func finishSwap(r1: Int, c1: Int, r2: Int, c2: Int, tileA: TileNode, tileB: TileNode) {
        let isSpecialCombo =
            tileA.special == .colorBomb ||
            tileB.special == .colorBomb ||
            (tileA.special != .none && tileB.special != .none)

        if isSpecialCombo {
            movesLeft = max(0, movesLeft - 1)
            combo = 1
            haptics.impactOccurred()
            triggerSpecialCombo(r1: r1, c1: c1, r2: r2, c2: c2, a: tileA, b: tileB)
            emitSnapshot()
            scheduleGravityStep(delay: 0.21)
            return
        }

        let groups = findMatchGroups(preferA: (r2, c2), preferB: (r1, c1))
        if groups.isEmpty {
            grid[r1][c1] = tileA
            grid[r2][c2] = tileB
            tileA.row = r1; tileA.col = c1
            tileB.row = r2; tileB.col = c2
            NativeAudioEngine.shared.sfxInvalid()

            let revA = SKAction.move(to: cellCenter(r: r1, c: c1), duration: 0.14)
            let revB = SKAction.move(to: cellCenter(r: r2, c: c2), duration: 0.14)
            revA.timingFunction = Self.easeOutCubic
            revB.timingFunction = Self.easeOutCubic
            tileA.sprite.run(revA)
            tileB.sprite.run(revB) { [weak self] in
                self?.busy = false
            }
            return
        }

        movesLeft = max(0, movesLeft - 1)
        combo = 1
        haptics.impactOccurred()
        clearMatchGroups(groups)
        emitSnapshot()
        scheduleGravityStep(delay: 0.16)
    }

    private func quickMatchesAt(_ r: Int, _ c: Int) -> Bool {
        guard let t = grid[r][c], t.special != .colorBomb else { return false }
        let col = t.color

        var h = 1
        var cc = c - 1
        while cc >= 0, let nt = grid[r][cc], nt.special != .colorBomb, nt.color == col { h += 1; cc -= 1 }
        cc = c + 1
        while cc < level.cols, let nt = grid[r][cc], nt.special != .colorBomb, nt.color == col { h += 1; cc += 1 }
        if h >= 3 { return true }

        var v = 1
        var rr = r - 1
        while rr >= 0, let nt = grid[rr][c], nt.special != .colorBomb, nt.color == col { v += 1; rr -= 1 }
        rr = r + 1
        while rr < level.rows, let nt = grid[rr][c], nt.special != .colorBomb, nt.color == col { v += 1; rr += 1 }
        return v >= 3
    }

    private func findMatchGroups(
        preferA: (r: Int, c: Int)? = nil,
        preferB: (r: Int, c: Int)? = nil
    ) -> [MatchGroup] {
        struct Run {
            let cells: [(r: Int, c: Int)]
            let color: CandyColor
            let isHoriz: Bool
        }
        var runs: [Run] = []

        for r in 0..<level.rows {
            var c = 0
            while c < level.cols {
                guard let t = grid[r][c], t.special != .colorBomb else { c += 1; continue }
                var end = c + 1
                while end < level.cols, let nt = grid[r][end], nt.special != .colorBomb, nt.color == t.color {
                    end += 1
                }
                if end - c >= 3 {
                    runs.append(Run(cells: (c..<end).map { (r, $0) }, color: t.color, isHoriz: true))
                }
                c = end
            }
        }

        for c in 0..<level.cols {
            var r = 0
            while r < level.rows {
                guard let t = grid[r][c], t.special != .colorBomb else { r += 1; continue }
                var end = r + 1
                while end < level.rows, let nt = grid[end][c], nt.special != .colorBomb, nt.color == t.color {
                    end += 1
                }
                if end - r >= 3 {
                    runs.append(Run(cells: (r..<end).map { ($0, c) }, color: t.color, isHoriz: false))
                }
                r = end
            }
        }

        if runs.isEmpty { return [] }

        var used = Array(repeating: false, count: runs.count)
        var groups: [MatchGroup] = []

        for i in 0..<runs.count {
            if used[i] { continue }
            used[i] = true
            var cluster = [runs[i]]
            var changed = true
            while changed {
                changed = false
                for j in 0..<runs.count where !used[j] && runs[j].color == runs[i].color {
                    let overlaps = cluster.contains { cr in
                        cr.cells.contains { a in runs[j].cells.contains { b in a.r == b.r && a.c == b.c } }
                    }
                    if overlaps {
                        used[j] = true
                        cluster.append(runs[j])
                        changed = true
                    }
                }
            }

            cellKeySet.removeAll(keepingCapacity: true)
            var merged: [(r: Int, c: Int)] = []
            var hasH = false
            var hasV = false
            var maxLen = 0
            for item in cluster {
                if item.isHoriz { hasH = true } else { hasV = true }
                maxLen = max(maxLen, item.cells.count)
                for p in item.cells {
                    if cellKeySet.insert(pack(p.r, p.c)).inserted {
                        merged.append(p)
                    }
                }
            }

            var special: SpecialType = .none
            if maxLen >= 5 { special = .colorBomb }
            else if hasH && hasV && merged.count >= 5 { special = .wrapped }
            else if maxLen == 4 { special = hasH ? .stripedV : .stripedH }

            var spawn = merged[merged.count / 2]
            if let pa = preferA, cellKeySet.contains(pack(pa.r, pa.c)) {
                spawn = pa
            } else if let pb = preferB, cellKeySet.contains(pack(pb.r, pb.c)) {
                spawn = pb
            }

            groups.append(MatchGroup(
                cells: merged,
                color: runs[i].color,
                specialToSpawn: special,
                spawnR: spawn.r,
                spawnC: spawn.c
            ))
        }
        return groups
    }

    private func triggerSpecialCombo(r1: Int, c1: Int, r2: Int, c2: Int, a: TileNode, b: TileNode) {
        var clearKeys = Set<Int>(minimumCapacity: 64)
        func addCell(_ r: Int, _ c: Int) {
            if r >= 0, c >= 0, r < level.rows, c < level.cols, cells[r][c].active {
                clearKeys.insert(pack(r, c))
            }
        }

        let center = cellCenter(r: r2, c: c2)
        let isBombA = a.special == .colorBomb
        let isBombB = b.special == .colorBomb
        let isWrapA = a.special == .wrapped
        let isWrapB = b.special == .wrapped
        let isStripeA = a.special == .stripedH || a.special == .stripedV
        let isStripeB = b.special == .stripedH || b.special == .stripedV

        if isBombA && isBombB {
            for r in 0..<level.rows {
                for c in 0..<level.cols { addCell(r, c) }
            }
            spawnRing(at: center, maxRadius: cellSize * 5.2, color: UIColor(hex: 0xFFF3B0), duration: 0.55)
            spawnFloat(at: center, text: "Siêu nổ cầu vồng!", colorHex: 0xFFE066, scale: 1.2)
            NativeAudioEngine.shared.sfxColorBomb()
            NativeAudioEngine.shared.sfxBomb()
        } else if isBombA || isBombB {
            let other = isBombA ? b : a
            let bombPos = isBombA ? cellCenter(r: r2, c: c2) : cellCenter(r: r1, c: c1)
            addCell(r1, c1); addCell(r2, c2)
            let targetColor = other.color
            let transform = other.special
            NativeAudioEngine.shared.sfxColorBomb()

            for r in 0..<level.rows {
                for c in 0..<level.cols {
                    if let t = grid[r][c], t.color == targetColor {
                        let pt = cellCenter(r: r, c: c)
                        spawnBeam(from: bombPos, to: pt, color: UIColor(hex: targetColor.lightHex), width: 10)
                        if transform == .stripedH || transform == .stripedV {
                            t.special = Bool.random() ? .stripedH : .stripedV
                        } else if transform == .wrapped {
                            t.special = .wrapped
                        }
                        addCell(r, c)
                    }
                }
            }
            spawnFloat(at: center, text: "Bão cầu vồng!", colorHex: 0xFFE066, scale: 1.16)
        } else if isWrapA && isWrapB {
            for dr in -2...2 {
                for dc in -2...2 { addCell(r2 + dr, c2 + dc) }
            }
            spawnRing(at: center, maxRadius: cellSize * 3.1, color: UIColor(hex: 0xFFE08A), duration: 0.45)
            spawnFloat(at: center, text: "Đại nổ 5×5!", colorHex: 0xFFD166, scale: 1.16)
            NativeAudioEngine.shared.sfxBomb()
        } else if (isStripeA && isWrapB) || (isWrapA && isStripeB) {
            for dr in -1...1 {
                let rr = r2 + dr
                if rr >= 0 && rr < level.rows {
                    for c in 0..<level.cols { addCell(rr, c) }
                    spawnBeamRow(r: rr, color: .white, width: 20)
                }
            }
            for dc in -1...1 {
                let cc = c2 + dc
                if cc >= 0 && cc < level.cols {
                    for r in 0..<level.rows { addCell(r, cc) }
                    spawnBeamCol(c: cc, color: .white, width: 20)
                }
            }
            spawnFloat(at: center, text: "Chữ thập ánh sáng!", colorHex: 0xFFFFFF, scale: 1.14)
            NativeAudioEngine.shared.sfxStriped()
            NativeAudioEngine.shared.sfxBomb()
        } else if isStripeA && isStripeB {
            for c in 0..<level.cols { addCell(r2, c) }
            for r in 0..<level.rows { addCell(r, c2) }
            spawnBeamRow(r: r2, color: UIColor(hex: a.color.lightHex), width: 18)
            spawnBeamCol(c: c2, color: UIColor(hex: b.color.lightHex), width: 18)
            spawnFloat(at: center, text: "Tia chữ thập!", colorHex: 0xFFFFFF, scale: 1.1)
            NativeAudioEngine.shared.sfxStriped()
        }

        executeClearSet(initialKeys: clearKeys, spawns: [])
    }

    private func clearMatchGroups(_ groups: [MatchGroup]) {
        var clearKeys = Set<Int>(minimumCapacity: 32)
        var spawns: [(r: Int, c: Int, color: CandyColor, special: SpecialType)] = []

        for g in groups {
            for p in g.cells { clearKeys.insert(pack(p.r, p.c)) }
            if g.specialToSpawn != .none {
                spawns.append((g.spawnR, g.spawnC, g.color, g.specialToSpawn))
            }
        }

        NativeAudioEngine.shared.sfxMatch(combo: combo)
        if combo >= 2 || clearKeys.count >= 5 {
            let labels = ["", "", "Ngọt ngào!", "Tuyệt vời!", "Xuất sắc!", "Siêu phẩm!", "Huyền thoại!"]
            let text = combo >= labels.count ? "Thần kỳ!" : labels[max(2, min(combo, labels.count - 1))]
            let first = groups[0].cells[0]
            let pt = cellCenter(r: first.r, c: first.c)
            spawnFloat(at: CGPoint(x: pt.x, y: pt.y + cellSize * 0.35), text: text, colorHex: 0xFFF3B0, scale: 1.1)
        }

        executeClearSet(initialKeys: clearKeys, spawns: spawns)
    }

    private func executeClearSet(
        initialKeys: Set<Int>,
        spawns: [(r: Int, c: Int, color: CandyColor, special: SpecialType)]
    ) {
        var spawnKeys = Set<Int>(minimumCapacity: spawns.count)
        for s in spawns { spawnKeys.insert(pack(s.r, s.c)) }

        var queue = Array(initialKeys)
        var processed = initialKeys
        var frostingHits = Set<Int>()

        var idx = 0
        while idx < queue.count {
            let key = queue[idx]; idx += 1
            let r = unpackR(key)
            let c = unpackC(key)

            if r > 0 && cells[r - 1][c].frosting > 0 { frostingHits.insert(pack(r - 1, c)) }
            if r + 1 < level.rows && cells[r + 1][c].frosting > 0 { frostingHits.insert(pack(r + 1, c)) }
            if c > 0 && cells[r][c - 1].frosting > 0 { frostingHits.insert(pack(r, c - 1)) }
            if c + 1 < level.cols && cells[r][c + 1].frosting > 0 { frostingHits.insert(pack(r, c + 1)) }

            guard let tile = grid[r][c], !spawnKeys.contains(key) else { continue }
            switch tile.special {
            case .stripedH:
                spawnBeamRow(r: r, color: UIColor(hex: tile.color.lightHex), width: 18)
                NativeAudioEngine.shared.sfxStriped()
                for cc in 0..<level.cols where cells[r][cc].active {
                    let nk = pack(r, cc)
                    if processed.insert(nk).inserted { queue.append(nk) }
                }
            case .stripedV:
                spawnBeamCol(c: c, color: UIColor(hex: tile.color.lightHex), width: 18)
                NativeAudioEngine.shared.sfxStriped()
                for rr in 0..<level.rows where cells[rr][c].active {
                    let nk = pack(rr, c)
                    if processed.insert(nk).inserted { queue.append(nk) }
                }
            case .wrapped:
                let center = cellCenter(r: r, c: c)
                spawnRing(at: center, maxRadius: cellSize * 1.9, color: UIColor(hex: tile.color.lightHex), duration: 0.34)
                NativeAudioEngine.shared.sfxBomb()
                for dr in -1...1 {
                    for dc in -1...1 {
                        let nr = r + dr, nc = c + dc
                        if nr >= 0, nc >= 0, nr < level.rows, nc < level.cols {
                            if cells[nr][nc].frosting > 0 { frostingHits.insert(pack(nr, nc)) }
                            if cells[nr][nc].active {
                                let nk = pack(nr, nc)
                                if processed.insert(nk).inserted { queue.append(nk) }
                            }
                        }
                    }
                }
            case .colorBomb:
                var counts = [0, 0, 0, 0, 0, 0]
                for rr in 0..<level.rows {
                    for cc in 0..<level.cols {
                        if let tt = grid[rr][cc], tt.special != .colorBomb {
                            counts[tt.color.rawValue] += 1
                        }
                    }
                }
                var bestIdx = 0
                for k in 1..<counts.count where counts[k] > counts[bestIdx] { bestIdx = k }
                let bestColor = CandyColor(rawValue: bestIdx) ?? .strawberry
                let bombPt = cellCenter(r: r, c: c)
                NativeAudioEngine.shared.sfxColorBomb()
                for rr in 0..<level.rows {
                    for cc in 0..<level.cols {
                        if let tt = grid[rr][cc], tt.color == bestColor {
                            spawnBeam(from: bombPt, to: cellCenter(r: rr, c: cc), color: UIColor(hex: bestColor.lightHex), width: 9)
                            let nk = pack(rr, cc)
                            if processed.insert(nk).inserted { queue.append(nk) }
                        }
                    }
                }
            case .none:
                break
            }
        }

        for key in processed {
            let r = unpackR(key), c = unpackC(key)
            if cells[r][c].frosting > 0 { frostingHits.insert(key) }
        }

        var gained = 0
        var avgX: CGFloat = 0
        var avgY: CGFloat = 0
        var clearedCount = 0

        for key in processed {
            let r = unpackR(key), c = unpackC(key)
            let pt = cellCenter(r: r, c: c)

            if cells[r][c].ice > 0 {
                cells[r][c].ice -= 1
                spawnBurst(at: pt, color: UIColor(hex: 0xBAE6FD), count: 4)
                NativeAudioEngine.shared.sfxIce()
                if cells[r][c].ice == 0 {
                    iceRemaining = max(0, iceRemaining - 1)
                    iceSprites[r][c]?.removeFromParent()
                    iceSprites[r][c] = nil
                    gained += 180
                } else {
                    iceSprites[r][c]?.texture = CandyTextureAtlas.shared.iceTexture(strength: 1)
                    gained += 90
                }
            }

            if spawnKeys.contains(key) { continue }

            if let tile = grid[r][c] {
                grid[r][c] = nil
                colorCollected[tile.color, default: 0] += 1
                spawnBurst(at: pt, color: UIColor(hex: tile.color.primaryHex), count: 5)
                spawnRing(at: pt, maxRadius: cellSize * 0.56, color: UIColor(hex: tile.color.lightHex), duration: 0.24)

                let popOut = SKAction.group([
                    SKAction.scale(to: 0.12, duration: 0.13),
                    SKAction.fadeOut(withDuration: 0.13),
                ])
                popOut.timingFunction = Self.easeOutCubic
                tile.sprite.run(SKAction.sequence([popOut, SKAction.removeFromParent()]))

                gained += 60
                avgX += pt.x
                avgY += pt.y
                clearedCount += 1
            }
        }

        for fKey in frostingHits {
            let r = unpackR(fKey), c = unpackC(fKey)
            if cells[r][c].frosting > 0 {
                let pt = cellCenter(r: r, c: c)
                cells[r][c].frosting -= 1
                spawnBurst(at: pt, color: UIColor(hex: 0xF3E5D0), count: 6)
                NativeAudioEngine.shared.sfxIce()
                if cells[r][c].frosting == 0 {
                    frostingRemaining = max(0, frostingRemaining - 1)
                    frostingSprites[r][c]?.removeFromParent()
                    frostingSprites[r][c] = nil
                    gained += 220
                } else {
                    frostingSprites[r][c]?.texture = CandyTextureAtlas.shared.frostingTexture(strength: 1)
                    gained += 100
                }
            }
        }

        for s in spawns {
            let scaleDown = SKAction.scale(to: 1.0, duration: 0.18)
            scaleDown.timingFunction = Self.easeOutCubic
            if let existing = grid[s.r][s.c] {
                existing.color = s.color
                existing.special = s.special
                existing.refreshTexture()
                existing.sprite.setScale(1.32)
                existing.sprite.run(scaleDown)
            } else {
                let tile = TileNode(color: s.color, special: s.special, row: s.r, col: s.c, size: cellSize)
                tile.sprite.position = cellCenter(r: s.r, c: s.c)
                tile.sprite.setScale(1.32)
                tileLayer.addChild(tile.sprite)
                grid[s.r][s.c] = tile
                tile.sprite.run(scaleDown)
            }
            spawnRing(at: cellCenter(r: s.r, c: s.c), maxRadius: cellSize * 0.85, color: .white, duration: 0.3)
        }

        let mult = 1.0 + Double(combo - 1) * 0.35
        let finalGain = Int((Double(gained) * mult).rounded())
        score += finalGain
        if clearedCount > 0 && finalGain > 0 {
            spawnFloat(
                at: CGPoint(x: avgX / CGFloat(clearedCount), y: avgY / CGFloat(clearedCount)),
                text: "+\(finalGain)",
                colorHex: 0xFFFFFF,
                scale: 0.96
            )
        }
    }

    private func scheduleGravityStep(delay: TimeInterval) {
        run(SKAction.sequence([
            SKAction.wait(forDuration: delay),
            SKAction.run { [weak self] in self?.applyGravityAndRefill() }
        ]))
    }

    private func applyGravityAndRefill() {
        var maxFallDur: TimeInterval = 0.18

        for c in 0..<level.cols {
            var writeR = level.rows - 1
            for r in stride(from: level.rows - 1, through: 0, by: -1) {
                if !cells[r][c].active || cells[r][c].frosting > 0 {
                    writeR = r - 1
                    continue
                }
                while writeR > r && (!cells[writeR][c].active || cells[writeR][c].frosting > 0) {
                    writeR -= 1
                }
                if let tile = grid[r][c] {
                    if writeR != r && grid[writeR][c] == nil {
                        grid[writeR][c] = tile
                        grid[r][c] = nil
                        tile.row = writeR
                        tile.col = c
                        let dist = abs(writeR - r)
                        let dur = min(0.26, 0.12 + Double(dist) * 0.028)
                        maxFallDur = max(maxFallDur, dur)
                        let mv = SKAction.move(to: cellCenter(r: writeR, c: c), duration: dur)
                        mv.timingFunction = Self.easeOutCubic
                        tile.sprite.run(mv)
                    }
                    writeR -= 1
                }
            }

            var spawnIdx = 0
            for r in stride(from: level.rows - 1, through: 0, by: -1) {
                if cells[r][c].active && cells[r][c].frosting == 0 && grid[r][c] == nil {
                    spawnIdx += 1
                    let col = randomColor()
                    let tile = TileNode(color: col, special: .none, row: r, col: c, size: cellSize)
                    let target = cellCenter(r: r, c: c)
                    let startY = boardOrigin.y + (CGFloat(level.rows) + CGFloat(spawnIdx) * 0.72) * cellSize
                    tile.sprite.position = CGPoint(x: target.x, y: startY)
                    tile.sprite.alpha = 0.0
                    tileLayer.addChild(tile.sprite)
                    grid[r][c] = tile

                    let dur = min(0.29, 0.15 + Double(level.rows - r + spawnIdx) * 0.022)
                    maxFallDur = max(maxFallDur, dur)
                    let mv = SKAction.move(to: target, duration: dur)
                    mv.timingFunction = Self.easeOutCubic
                    let fade = SKAction.fadeIn(withDuration: 0.09)
                    tile.sprite.run(SKAction.group([mv, fade]))
                }
            }
        }

        run(SKAction.sequence([
            SKAction.wait(forDuration: maxFallDur + 0.025),
            SKAction.run { [weak self] in self?.checkAfterSettle() }
        ]))
    }

    private func checkAfterSettle() {
        let groups = findMatchGroups()
        if !groups.isEmpty {
            combo += 1
            clearMatchGroups(groups)
            emitSnapshot()
            scheduleGravityStep(delay: 0.16)
            return
        }

        combo = 0

        if areGoalsComplete() {
            if movesLeft > 0 {
                message = "Hoàn thành! Thưởng lượt dư!"
                emitSnapshot()
                runBonusStep()
                return
            }
            finishRound(status: .won)
            return
        }

        if movesLeft <= 0 {
            finishRound(status: .lost)
            return
        }

        currentHint = findBestHint()
        busy = false
        if currentHint == nil {
            shuffleBoard()
        }
        emitSnapshot()
    }

    private func runBonusStep() {
        if movesLeft > 0 {
            movesLeft -= 1
            score += 320
            let rr = Int.random(in: 0..<level.rows)
            let cc = Int.random(in: 0..<level.cols)
            let pt = cellCenter(r: rr, c: cc)
            spawnBurst(at: pt, color: UIColor(hex: 0xFFE066), count: 7)
            spawnRing(at: pt, maxRadius: cellSize * 0.85, color: UIColor(hex: 0xFFF3B0), duration: 0.28)
            spawnFloat(at: pt, text: "+320", colorHex: 0xFFE066, scale: 1.0)
            NativeAudioEngine.shared.sfxMatch(combo: min(7, ((level.moves - movesLeft) % 7) + 1))
            emitSnapshot()

            run(SKAction.sequence([
                SKAction.wait(forDuration: 0.12),
                SKAction.run { [weak self] in self?.runBonusStep() }
            ]))
        } else {
            message = nil
            finishRound(status: .won)
        }
    }

    private func finishRound(status newStatus: RoundStatus) {
        status = newStatus
        busy = false
        hintActive = false
        message = nil
        clearHintVisuals()
        clearSelectionVisual()

        if newStatus == .won {
            NativeAudioEngine.shared.sfxWin()
            for i in 0..<6 {
                let px = boardOrigin.x + (CGFloat(i) + 0.5) * (cellSize * CGFloat(level.cols)) / 6.0
                let py = boardOrigin.y + cellSize * CGFloat(2 + (i % 3))
                let col = CandyColor(rawValue: i % 6) ?? .strawberry
                spawnBurst(at: CGPoint(x: px, y: py), color: UIColor(hex: col.lightHex), count: 10)
            }
        } else {
            NativeAudioEngine.shared.sfxLose()
        }
        emitSnapshot()
    }

    // MARK: - Hint Solver (Fast Early-Exit, Zero String Allocations)

    private func findBestHint() -> HintMove? {
        var best: HintMove?
        var neededMask = 0
        for g in goalsProgress() where g.type == .color && !g.isDone {
            if let col = g.color { neededMask |= (1 << col.rawValue) }
        }

        func eval(_ r1: Int, _ c1: Int, _ r2: Int, _ c2: Int) {
            guard let a = grid[r1][c1], let b = grid[r2][c2],
                  cells[r1][c1].active, cells[r2][c2].active,
                  cells[r1][c1].frosting == 0, cells[r2][c2].frosting == 0 else { return }

            if a.special == .colorBomb || b.special == .colorBomb || (a.special != .none && b.special != .none) {
                let prio = 200 + ((a.special == .colorBomb || b.special == .colorBomb) ? 100 : 40)
                if best == nil || prio > best!.priority {
                    best = HintMove(r1: r1, c1: c1, r2: r2, c2: c2, priority: prio)
                }
                return
            }

            if a.color == b.color { return }

            grid[r1][c1] = b
            grid[r2][c2] = a
            let possible = quickMatchesAt(r1, c1) || quickMatchesAt(r2, c2)
            guard possible else {
                grid[r1][c1] = a
                grid[r2][c2] = b
                return
            }
            let groups = findMatchGroups()
            grid[r1][c1] = a
            grid[r2][c2] = b

            guard !groups.isEmpty else { return }
            var prio = 0
            for g in groups {
                prio += g.cells.count * 10
                switch g.specialToSpawn {
                case .colorBomb: prio += 140
                case .wrapped: prio += 90
                case .stripedH, .stripedV: prio += 55
                case .none: break
                }
                if (neededMask & (1 << g.color.rawValue)) != 0 { prio += 35 }
                for cell in g.cells {
                    if cells[cell.r][cell.c].ice > 0 { prio += 28 }
                    if (cell.r > 0 && cells[cell.r - 1][cell.c].frosting > 0) ||
                       (cell.r + 1 < level.rows && cells[cell.r + 1][cell.c].frosting > 0) ||
                       (cell.c > 0 && cells[cell.r][cell.c - 1].frosting > 0) ||
                       (cell.c + 1 < level.cols && cells[cell.r][cell.c + 1].frosting > 0) {
                        prio += 22
                    }
                }
            }
            if best == nil || prio > best!.priority {
                best = HintMove(r1: r1, c1: c1, r2: r2, c2: c2, priority: prio)
            }
        }

        for r in 0..<level.rows {
            for c in 0..<level.cols {
                if c + 1 < level.cols { eval(r, c, r, c + 1) }
                if r + 1 < level.rows { eval(r, c, r + 1, c) }
            }
        }
        return best
    }

    // MARK: - Pooled Metal Visual FX

    private func showSelectionVisual(at cell: (r: Int, c: Int)) {
        clearSelectionVisual()
        let ring = SKSpriteNode(
            texture: CandyTextureAtlas.shared.hintTexture(),
            size: CGSize(width: cellSize * 0.96, height: cellSize * 0.96)
        )
        ring.position = cellCenter(r: cell.r, c: cell.c)
        ring.zPosition = 15
        ring.color = .white
        ring.colorBlendFactor = 0.5
        hintLayer.addChild(ring)
        selectRing = ring
    }

    private func clearSelectionVisual() {
        selectRing?.removeFromParent()
        selectRing = nil
    }

    private func showHintVisuals(_ hint: HintMove) {
        clearHintVisuals()
        let tex = CandyTextureAtlas.shared.hintTexture()
        let grow = SKAction.scale(to: 1.11, duration: 0.44)
        grow.timingFunction = Self.easeInOutCubic
        let shrink = SKAction.scale(to: 0.94, duration: 0.44)
        shrink.timingFunction = Self.easeInOutCubic
        let pulse = SKAction.repeatForever(SKAction.sequence([grow, shrink]))

        let rA = SKSpriteNode(texture: tex, size: CGSize(width: cellSize * 0.98, height: cellSize * 0.98))
        rA.position = cellCenter(r: hint.r1, c: hint.c1)
        rA.zPosition = 16
        rA.run(pulse)
        hintLayer.addChild(rA)
        hintRingA = rA

        let rB = SKSpriteNode(texture: tex, size: CGSize(width: cellSize * 0.98, height: cellSize * 0.98))
        rB.position = cellCenter(r: hint.r2, c: hint.c2)
        rB.zPosition = 16
        rB.run(pulse)
        hintLayer.addChild(rB)
        hintRingB = rB
    }

    private func clearHintVisuals() {
        hintRingA?.removeAllActions()
        hintRingB?.removeAllActions()
        hintRingA?.removeFromParent()
        hintRingB?.removeFromParent()
        hintRingA = nil
        hintRingB = nil
    }

    private func spawnBurst(at pt: CGPoint, color: UIColor, count: Int) {
        guard activeParticleCount < maxActiveParticles else { return }
        let clampedCount = min(count, maxActiveParticles - activeParticleCount)
        for i in 0..<clampedCount {
            let p = particlePool.popLast() ?? SKSpriteNode()
            p.texture = CandyTextureAtlas.shared.particleTexture(diamond: i % 2 == 0)
            p.size = CGSize(width: 8, height: 8)
            p.color = color
            p.colorBlendFactor = 1.0
            p.position = pt
            p.alpha = 1.0
            p.setScale(1.0)
            p.zPosition = 40
            fxLayer.addChild(p)
            activeParticleCount += 1

            let ang = CGFloat.random(in: 0..<(CGFloat.pi * 2))
            let dist = CGFloat.random(in: (cellSize * 0.55)...(cellSize * 1.38))
            let dx = cos(ang) * dist
            let dy = sin(ang) * dist - cellSize * 0.25
            let dur = TimeInterval.random(in: 0.26...0.44)

            let move = SKAction.moveBy(x: dx, y: dy, duration: dur)
            move.timingFunction = Self.easeOutCubic
            let fade = SKAction.fadeOut(withDuration: dur)
            let shrink = SKAction.scale(to: 0.2, duration: dur)
            p.run(SKAction.sequence([
                SKAction.group([move, fade, shrink]),
                SKAction.run { [weak self, weak p] in
                    guard let self, let p else { return }
                    self.activeParticleCount = max(0, self.activeParticleCount - 1)
                    self.recycleNode(p, into: &self.particlePool)
                }
            ]))
        }
    }

    private func spawnRing(at pt: CGPoint, maxRadius: CGFloat, color: UIColor, duration: TimeInterval) {
        let ring = ringPool.popLast() ?? SKSpriteNode()
        ring.texture = CandyTextureAtlas.shared.hintTexture()
        ring.size = CGSize(width: 14, height: 14)
        ring.position = pt
        ring.color = color
        ring.colorBlendFactor = 0.85
        ring.alpha = 0.95
        ring.setScale(1.0)
        ring.zPosition = 35
        fxLayer.addChild(ring)

        let targetScale = (maxRadius * 2) / 14.0
        let grow = SKAction.scale(to: targetScale, duration: duration)
        grow.timingFunction = Self.easeOutCubic
        let fade = SKAction.fadeOut(withDuration: duration)
        ring.run(SKAction.sequence([
            SKAction.group([grow, fade]),
            SKAction.run { [weak self, weak ring] in
                guard let self, let ring else { return }
                self.recycleNode(ring, into: &self.ringPool)
            }
        ]))
    }

    private func spawnBeam(from p1: CGPoint, to p2: CGPoint, color: UIColor, width: CGFloat) {
        let dx = p2.x - p1.x
        let dy = p2.y - p1.y
        let len = max(1, hypot(dx, dy))
        let beam = beamPool.popLast() ?? SKSpriteNode()
        beam.texture = CandyTextureAtlas.shared.glowBeamTexture()
        beam.size = CGSize(width: len, height: width)
        beam.color = color
        beam.colorBlendFactor = 0.85
        beam.position = CGPoint(x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2)
        beam.zRotation = atan2(dy, dx)
        beam.alpha = 1.0
        beam.setScale(1.0)
        beam.blendMode = .add
        beam.zPosition = 38
        fxLayer.addChild(beam)

        beam.run(SKAction.sequence([
            SKAction.fadeOut(withDuration: 0.24),
            SKAction.run { [weak self, weak beam] in
                guard let self, let beam else { return }
                self.recycleNode(beam, into: &self.beamPool)
            }
        ]))
    }

    private func spawnBeamRow(r: Int, color: UIColor, width: CGFloat) {
        let p1 = CGPoint(x: boardOrigin.x, y: cellCenter(r: r, c: 0).y)
        let p2 = CGPoint(x: boardOrigin.x + cellSize * CGFloat(level.cols), y: p1.y)
        spawnBeam(from: p1, to: p2, color: color, width: width)
    }

    private func spawnBeamCol(c: Int, color: UIColor, width: CGFloat) {
        let p1 = CGPoint(x: cellCenter(r: 0, c: c).x, y: boardOrigin.y)
        let p2 = CGPoint(x: p1.x, y: boardOrigin.y + cellSize * CGFloat(level.rows))
        spawnBeam(from: p1, to: p2, color: color, width: width)
    }

    private func spawnFloat(at pt: CGPoint, text: String, colorHex: UInt32, scale: CGFloat) {
        let tex = CandyTextureAtlas.shared.textTexture(for: text, colorHex: colorHex)
        let texSize = tex.size()
        guard texSize.height > 0 else { return }

        let targetHeight = max(20, cellSize * 0.44) * scale
        let aspect = texSize.width / texSize.height

        let node = floatPool.popLast() ?? SKSpriteNode()
        node.texture = tex
        node.size = CGSize(width: targetHeight * aspect, height: targetHeight)
        node.position = pt
        node.alpha = 1.0
        node.colorBlendFactor = 0.0
        node.setScale(0.86)
        node.zPosition = 45
        fxLayer.addChild(node)

        let popUp = SKAction.scale(to: 1.0, duration: 0.14)
        popUp.timingFunction = Self.easeOutCubic
        let rise = SKAction.moveBy(x: 0, y: cellSize * 0.72, duration: 0.72)
        rise.timingFunction = Self.easeOutCubic
        let fade = SKAction.sequence([SKAction.wait(forDuration: 0.34), SKAction.fadeOut(withDuration: 0.38)])
        node.run(SKAction.sequence([
            SKAction.group([popUp, rise, fade]),
            SKAction.run { [weak self, weak node] in
                guard let self, let node else { return }
                self.recycleNode(node, into: &self.floatPool)
            }
        ]))
    }

    // MARK: - Frame Update (Auto-Hint Only, Always Silky 60fps)

    override func update(_ currentTime: TimeInterval) {
        if lastUpdateTime == 0 { lastUpdateTime = currentTime }
        let dt = min(0.05, max(0.001, currentTime - lastUpdateTime))
        lastUpdateTime = currentTime

        if status == .playing && !busy {
            idleTimer += dt
            if idleTimer >= 4.5 && !hintActive {
                if currentHint == nil { currentHint = findBestHint() }
                if let hint = currentHint {
                    hintActive = true
                    showHintVisuals(hint)
                    emitSnapshot()
                }
            }
        }
    }

    // MARK: - Snapshot & Goals

    private func goalsProgress() -> [GoalProgress] {
        level.goals.map { g in
            let current: Int
            switch g.type {
            case .score: current = score
            case .ice: current = iceInitial - iceRemaining
            case .frosting: current = frostingInitial - frostingRemaining
            case .color: current = g.color.flatMap { colorCollected[$0] } ?? 0
            }
            return GoalProgress(type: g.type, target: g.target, current: min(g.target, current), color: g.color)
        }
    }

    private func areGoalsComplete() -> Bool {
        goalsProgress().allSatisfy { $0.isDone }
    }

    private func computeStars() -> Int {
        let (s1, s2, s3) = level.starThresholds
        if score >= s3 { return 3 }
        if score >= s2 { return 2 }
        if score >= s1 { return 1 }
        return status == .won ? 1 : 0
    }

    private func emitSnapshot() {
        let snap = GameSnapshot(
            levelId: level.id,
            score: score,
            movesLeft: movesLeft,
            starsEarned: computeStars(),
            starThresholds: level.starThresholds,
            goals: goalsProgress(),
            combo: combo,
            status: status,
            hintActive: hintActive,
            shuffling: shuffling,
            message: message
        )
        DispatchQueue.main.async { [weak self] in
            self?.onSnapshot?(snap)
        }
    }
}

private extension Array {
    subscript(safe index: Int) -> Element? {
        indices.contains(index) ? self[index] : nil
    }
}
