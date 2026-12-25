import SwiftUI

enum CandyColor: Int, CaseIterable, Codable, Hashable {
    case strawberry = 0
    case orange = 1
    case mint = 2
    case blueberry = 3
    case plum = 4
    case lemon = 5

    var name: String {
        switch self {
        case .strawberry: return "Dâu tây"
        case .orange: return "Cam mật"
        case .mint: return "Bạc hà"
        case .blueberry: return "Việt quất"
        case .plum: return "Nho tím"
        case .lemon: return "Chanh vàng"
        }
    }

    var primaryHex: UInt32 {
        switch self {
        case .strawberry: return 0xE83A5D
        case .orange: return 0xF58A1F
        case .mint: return 0x1DB87D
        case .blueberry: return 0x2A8AE8
        case .plum: return 0x9B4DE8
        case .lemon: return 0xE9C11E
        }
    }

    var lightHex: UInt32 {
        switch self {
        case .strawberry: return 0xFF8CA0
        case .orange: return 0xFFD07A
        case .mint: return 0x7CF2BE
        case .blueberry: return 0x8CD4FF
        case .plum: return 0xD9AEFF
        case .lemon: return 0xFFF194
        }
    }

    var darkHex: UInt32 {
        switch self {
        case .strawberry: return 0x8C1532
        case .orange: return 0x9E4306
        case .mint: return 0x0A6A46
        case .blueberry: return 0x0F438A
        case .plum: return 0x4F1A8A
        case .lemon: return 0x946C04
        }
    }
}

enum SpecialType: Int, Hashable {
    case none = 0
    case stripedH = 1
    case stripedV = 2
    case wrapped = 3
    case colorBomb = 4
}

enum GoalType: String, Codable, Hashable {
    case score
    case ice
    case frosting
    case color
}

struct LevelGoal: Identifiable, Hashable {
    let id = UUID()
    let type: GoalType
    let target: Int
    let color: CandyColor?
}

struct GoalProgress: Identifiable, Hashable {
    let id = UUID()
    let type: GoalType
    let target: Int
    let current: Int
    let color: CandyColor?

    var remaining: Int { max(0, target - current) }
    var isDone: Bool { current >= target }
}

struct WorldTheme: Identifiable, Hashable {
    let id: Int
    let name: String
    let subtitle: String
    let levelStart: Int
    let levelEnd: Int
    let imageName: String
    let accentHex: UInt32
    let boardTintRed: Double
    let boardTintGreen: Double
    let boardTintBlue: Double
}

struct LevelDef: Identifiable {
    let id: Int
    let worldId: Int
    let rows: Int
    let cols: Int
    let colors: Int
    let moves: Int
    let goals: [LevelGoal]
    let starThresholds: (Int, Int, Int)
    let layoutMask: [[Int]]
    let iceMap: [[Int]]
    let frostingMap: [[Int]]
}

struct HintMove: Equatable {
    let r1: Int
    let c1: Int
    let r2: Int
    let c2: Int
    let priority: Int
}

struct ProgressEntry: Codable, Equatable {
    var stars: Int
    var bestScore: Int
}

enum GameScreen: Equatable {
    case home
    case map
    case playing
}

enum RoundStatus: Equatable {
    case playing
    case won
    case lost
}

struct GameSnapshot {
    var levelId: Int
    var score: Int
    var movesLeft: Int
    var starsEarned: Int
    var starThresholds: (Int, Int, Int)
    var goals: [GoalProgress]
    var combo: Int
    var status: RoundStatus
    var hintActive: Bool
    var shuffling: Bool
    var message: String?
}

extension Color {
    init(hex: UInt32, alpha: Double = 1.0) {
        let r = Double((hex >> 16) & 0xFF) / 255.0
        let g = Double((hex >> 8) & 0xFF) / 255.0
        let b = Double(hex & 0xFF) / 255.0
        self.init(.sRGB, red: r, green: g, blue: b, opacity: alpha)
    }
}

extension UIColor {
    convenience init(hex: UInt32, alpha: CGFloat = 1.0) {
        let r = CGFloat((hex >> 16) & 0xFF) / 255.0
        let g = CGFloat((hex >> 8) & 0xFF) / 255.0
        let b = CGFloat(hex & 0xFF) / 255.0
        self.init(red: r, green: g, blue: b, alpha: alpha)
    }
}

struct FullBleedWorldBackground: View {
    let imageName: String

    var body: some View {
        GeometryReader { fullGeo in
            Image(imageName)
                .resizable()
                .scaledToFill()
                .frame(width: fullGeo.size.width, height: fullGeo.size.height)
                .clipped()
        }
        .ignoresSafeArea()
    }
}

