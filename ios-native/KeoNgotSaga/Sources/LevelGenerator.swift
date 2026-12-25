import Foundation

enum LevelRepository {
    static let totalLevels = 100

    static let worlds: [WorldTheme] = [
        WorldTheme(
            id: 1,
            name: "Vương Quốc Kem",
            subtitle: "Màn 1–20",
            levelStart: 1,
            levelEnd: 20,
            imageName: "world_cream_meadow",
            accentHex: 0xE83A5D,
            boardTintRed: 42.0 / 255.0,
            boardTintGreen: 24.0 / 255.0,
            boardTintBlue: 38.0 / 255.0
        ),
        WorldTheme(
            id: 2,
            name: "Vườn Dâu Tươi",
            subtitle: "Màn 21–40",
            levelStart: 21,
            levelEnd: 40,
            imageName: "world_berry_garden",
            accentHex: 0x1DB87D,
            boardTintRed: 18.0 / 255.0,
            boardTintGreen: 36.0 / 255.0,
            boardTintBlue: 30.0 / 255.0
        ),
        WorldTheme(
            id: 3,
            name: "Hồ Mật Ong",
            subtitle: "Màn 41–60",
            levelStart: 41,
            levelEnd: 60,
            imageName: "world_honey_lake",
            accentHex: 0xF58A1F,
            boardTintRed: 42.0 / 255.0,
            boardTintGreen: 28.0 / 255.0,
            boardTintBlue: 22.0 / 255.0
        ),
        WorldTheme(
            id: 4,
            name: "Đảo Bạc Hà",
            subtitle: "Màn 61–80",
            levelStart: 61,
            levelEnd: 80,
            imageName: "world_mint_island",
            accentHex: 0x2A8AE8,
            boardTintRed: 16.0 / 255.0,
            boardTintGreen: 32.0 / 255.0,
            boardTintBlue: 42.0 / 255.0
        ),
        WorldTheme(
            id: 5,
            name: "Đỉnh Tinh Thể",
            subtitle: "Màn 81–100",
            levelStart: 81,
            levelEnd: 100,
            imageName: "world_crystal_peak",
            accentHex: 0x9B4DE8,
            boardTintRed: 26.0 / 255.0,
            boardTintGreen: 18.0 / 255.0,
            boardTintBlue: 44.0 / 255.0
        ),
    ]

    static func world(for levelId: Int) -> WorldTheme {
        let clamped = max(1, min(totalLevels, levelId))
        let idx = (clamped - 1) / 20
        return worlds[min(idx, worlds.count - 1)]
    }

    private static let maskTemplates: [[[Int]]] = [
        // 0: Full 8x8
        Array(repeating: Array(repeating: 1, count: 8), count: 8),
        // 1: Soft Rounded Corners
        [
            [0, 1, 1, 1, 1, 1, 1, 0],
            [1, 1, 1, 1, 1, 1, 1, 1],
            [1, 1, 1, 1, 1, 1, 1, 1],
            [1, 1, 1, 1, 1, 1, 1, 1],
            [1, 1, 1, 1, 1, 1, 1, 1],
            [1, 1, 1, 1, 1, 1, 1, 1],
            [1, 1, 1, 1, 1, 1, 1, 1],
            [0, 1, 1, 1, 1, 1, 1, 0],
        ],
        // 2: Royal Cross Cut
        [
            [0, 0, 1, 1, 1, 1, 0, 0],
            [0, 1, 1, 1, 1, 1, 1, 0],
            [1, 1, 1, 1, 1, 1, 1, 1],
            [1, 1, 1, 1, 1, 1, 1, 1],
            [1, 1, 1, 1, 1, 1, 1, 1],
            [1, 1, 1, 1, 1, 1, 1, 1],
            [0, 1, 1, 1, 1, 1, 1, 0],
            [0, 0, 1, 1, 1, 1, 0, 0],
        ],
        // 3: Waist / Hourglass
        [
            [1, 1, 1, 1, 1, 1, 1, 1],
            [1, 1, 1, 1, 1, 1, 1, 1],
            [0, 1, 1, 1, 1, 1, 1, 0],
            [0, 1, 1, 1, 1, 1, 1, 0],
            [0, 1, 1, 1, 1, 1, 1, 0],
            [0, 1, 1, 1, 1, 1, 1, 0],
            [1, 1, 1, 1, 1, 1, 1, 1],
            [1, 1, 1, 1, 1, 1, 1, 1],
        ],
        // 4: Center Garden Window
        [
            [1, 1, 1, 1, 1, 1, 1, 1],
            [1, 1, 1, 1, 1, 1, 1, 1],
            [1, 1, 1, 1, 1, 1, 1, 1],
            [1, 1, 1, 0, 0, 1, 1, 1],
            [1, 1, 1, 0, 0, 1, 1, 1],
            [1, 1, 1, 1, 1, 1, 1, 1],
            [1, 1, 1, 1, 1, 1, 1, 1],
            [1, 1, 1, 1, 1, 1, 1, 1],
        ],
        // 5: Twin Arch
        [
            [0, 1, 1, 0, 0, 1, 1, 0],
            [1, 1, 1, 1, 1, 1, 1, 1],
            [1, 1, 1, 1, 1, 1, 1, 1],
            [1, 1, 1, 1, 1, 1, 1, 1],
            [1, 1, 1, 1, 1, 1, 1, 1],
            [1, 1, 1, 1, 1, 1, 1, 1],
            [1, 1, 1, 1, 1, 1, 1, 1],
            [0, 1, 1, 0, 0, 1, 1, 0],
        ],
        // 6: Terrace
        [
            [1, 1, 1, 1, 1, 1, 1, 1],
            [1, 1, 1, 1, 1, 1, 1, 1],
            [1, 1, 1, 1, 1, 1, 1, 1],
            [1, 1, 1, 1, 1, 1, 1, 1],
            [1, 1, 1, 1, 1, 1, 1, 1],
            [0, 1, 1, 1, 1, 1, 1, 0],
            [0, 1, 1, 1, 1, 1, 1, 0],
            [0, 0, 1, 1, 1, 1, 0, 0],
        ],
        // 7: Side Wings
        [
            [1, 1, 1, 1, 1, 1, 1, 1],
            [1, 1, 1, 1, 1, 1, 1, 1],
            [1, 1, 1, 1, 1, 1, 1, 1],
            [0, 1, 1, 1, 1, 1, 1, 0],
            [0, 1, 1, 1, 1, 1, 1, 0],
            [1, 1, 1, 1, 1, 1, 1, 1],
            [1, 1, 1, 1, 1, 1, 1, 1],
            [1, 1, 1, 1, 1, 1, 1, 1],
        ],
    ]

    static let allLevels: [LevelDef] = (1...totalLevels).map { buildLevel(id: $0) }

    static func level(_ id: Int) -> LevelDef {
        let idx = max(0, min(totalLevels - 1, id - 1))
        return allLevels[idx]
    }

    private struct SeededRNG {
        private var state: UInt32
        init(seed: UInt32) { self.state = seed }
        mutating func next() -> Double {
            state = state &* 1664525 &+ 1013904223
            return Double(state) / 4294967296.0
        }
    }

    private static func buildLevel(id: Int) -> LevelDef {
        let rows = 8
        let cols = 8
        let w = world(for: id)
        var rng = SeededRNG(seed: UInt32(id * 9187 + 421))
        let tier = (id - 1) / 20
        let localIdx = (id - 1) % 20

        let maskIdx: Int
        if id <= 3 { maskIdx = 0 }
        else if id == 4 { maskIdx = 1 }
        else { maskIdx = (id * 3 + tier) % maskTemplates.count }

        let layoutMask = maskTemplates[maskIdx]
        var iceMap = Array(repeating: Array(repeating: 0, count: cols), count: rows)
        var frostingMap = Array(repeating: Array(repeating: 0, count: cols), count: rows)

        let colors = (id <= 6 || id <= 38) ? 5 : (localIdx % 3 == 0 ? 6 : 5)

        enum Pattern { case score, color, frosting, iceColor, ice }
        let pattern: Pattern
        if id <= 2 { pattern = .score }
        else if id <= 4 { pattern = .color }
        else if id % 4 == 0 { pattern = .frosting }
        else if id % 3 == 0 { pattern = .iceColor }
        else if id % 2 == 1 { pattern = .ice }
        else { pattern = .color }

        var iceCount = 0
        var frostingCount = 0

        if pattern == .ice || pattern == .iceColor {
            let targetIceCells = min(28, 6 + Int(Double(id) * 0.24))
            let doubleChance = id < 18 ? 0.0 : min(0.65, Double(id - 15) / 90.0)
            for r in 1...6 {
                for c in 0...3 {
                    if iceCount >= targetIceCells { break }
                    if layoutMask[r][c] == 0 { continue }
                    let distCenter = abs(Double(r) - 3.5) + abs(Double(c) - 3.5)
                    let prob = max(0.18, 0.72 - distCenter * 0.1 + Double(tier) * 0.08)
                    if rng.next() < prob {
                        let strength = rng.next() < doubleChance ? 2 : 1
                        iceMap[r][c] = strength
                        iceCount += 1
                        let mc = cols - 1 - c
                        if layoutMask[r][mc] == 1 && mc != c {
                            iceMap[r][mc] = strength
                            iceCount += 1
                        }
                    }
                }
            }
            if iceCount < 4 {
                for r in 2...5 where iceCount < 6 {
                    for c in 2...5 where iceCount < 6 {
                        if layoutMask[r][c] == 1 && iceMap[r][c] == 0 {
                            iceMap[r][c] = 1
                            iceCount += 1
                        }
                    }
                }
            }
        }

        if pattern == .frosting || (id >= 26 && id % 5 == 0) {
            let targetBlocks = min(14, 4 + tier * 2 + (localIdx % 5))
            let rowsOrder = id % 2 == 0 ? [5, 6, 4] : [3, 4, 2, 5]
            for r in rowsOrder {
                if frostingCount >= targetBlocks { break }
                for c in 1...3 {
                    if frostingCount >= targetBlocks { break }
                    if layoutMask[r][c] == 0 || iceMap[r][c] > 0 { continue }
                    if rng.next() < 0.65 || frostingCount < 4 {
                        let str = (id >= 48 && rng.next() < 0.4) ? 2 : 1
                        frostingMap[r][c] = str
                        frostingCount += 1
                        let mc = cols - 1 - c
                        if layoutMask[r][mc] == 1 && iceMap[r][mc] == 0 && mc != c {
                            frostingMap[r][mc] = str
                            frostingCount += 1
                        }
                    }
                }
            }
        }

        for r in 0..<rows {
            for c in 0..<cols {
                if frostingMap[r][c] > 0 { iceMap[r][c] = 0 }
            }
        }

        iceCount = 0
        frostingCount = 0
        for r in 0..<rows {
            for c in 0..<cols {
                if layoutMask[r][c] == 1 && iceMap[r][c] > 0 { iceCount += 1 }
                if layoutMask[r][c] == 1 && frostingMap[r][c] > 0 { frostingCount += 1 }
            }
        }

        var goals: [LevelGoal] = []
        if iceCount > 0 { goals.append(LevelGoal(type: .ice, target: iceCount, color: nil)) }
        if frostingCount > 0 { goals.append(LevelGoal(type: .frosting, target: frostingCount, color: nil)) }

        if pattern == .color || pattern == .iceColor || goals.isEmpty {
            if pattern == .score {
                goals.append(LevelGoal(type: .score, target: 1600 + id * 450, color: nil))
            } else {
                let primaryIdx = Int(rng.next() * Double(colors)) % colors
                let primaryColor = CandyColor(rawValue: primaryIdx) ?? .strawberry
                let amount = min(42, 14 + Int(Double(id) * 0.24))
                goals.append(LevelGoal(type: .color, target: amount, color: primaryColor))
                if goals.count == 1 && id >= 12 {
                    let offset = 1 + Int(rng.next() * Double(colors - 1))
                    let secondIdx = (primaryIdx + offset) % colors
                    let secondColor = CandyColor(rawValue: secondIdx) ?? .orange
                    goals.append(LevelGoal(type: .color, target: min(34, 12 + Int(Double(id) * 0.16)), color: secondColor))
                }
            }
        }

        let baseMoves = 20 + tier * 2 + (iceCount > 16 ? 4 : 0) + (frostingCount > 8 ? 3 : 0)
        let moves = max(18, min(34, baseMoves + (localIdx % 5 == 0 ? 3 : 0) - (id > 70 ? 1 : 0)))

        let star1 = 1500 + id * 140
        let star2 = Int((Double(star1) * 1.65).rounded())
        let star3 = Int((Double(star1) * 2.45).rounded())

        return LevelDef(
            id: id,
            worldId: w.id,
            rows: rows,
            cols: cols,
            colors: colors,
            moves: moves,
            goals: goals,
            starThresholds: (star1, star2, star3),
            layoutMask: layoutMask,
            iceMap: iceMap,
            frostingMap: frostingMap
        )
    }
}
