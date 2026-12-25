import Combine
import SpriteKit
import SwiftUI

struct GameView: View {
    let levelId: Int
    @ObservedObject var store: GameStore
    let onSelectLevel: (Int) -> Void
    let onOpenMap: () -> Void

    @StateObject private var controller = GameSceneController()
    @State private var showVolumeSheet = false

    var body: some View {
        let world = LevelRepository.world(for: levelId)
        let snap = controller.snapshot
        let starMax = max(1, snap.starThresholds.2)
        let scorePct = min(1.0, Double(snap.score) / Double(starMax))
        let lowMoves = snap.movesLeft <= 5 && snap.status == .playing

        ZStack {
            FullBleedWorldBackground(imageName: world.imageName)

            LinearGradient(
                colors: [
                    Color(red: 20.0 / 255, green: 12.0 / 255, blue: 28.0 / 255, opacity: 0.46),
                    Color(red: 14.0 / 255, green: 8.0 / 255, blue: 22.0 / 255, opacity: 0.72),
                ],
                startPoint: .top,
                endPoint: .bottom
            )
            .ignoresSafeArea()

            GeometryReader { geo in
                let isLandscape = geo.size.width > geo.size.height
                let leftRailWidth = min(210, max(176, geo.size.width * 0.24))

                if isLandscape {
                    HStack(spacing: 10) {
                        landscapeLeftRail(world: world, snap: snap, scorePct: scorePct, lowMoves: lowMoves)
                            .frame(width: leftRailWidth)
                        boardContainer(world: world, snap: snap)
                        landscapeRightRail(snap: snap)
                            .frame(width: 82)
                    }
                    .padding(.horizontal, 10)
                    .padding(.vertical, 8)
                } else {
                    VStack(spacing: 8) {
                        portraitTopHUD(snap: snap, scorePct: scorePct, lowMoves: lowMoves)
                        boardContainer(world: world, snap: snap)
                        portraitBottomBar(snap: snap)
                    }
                    .padding(.horizontal, 10)
                    .padding(.vertical, 6)
                }
            }

            if snap.status != .playing {
                roundModal(snap: snap)
            }
        }
        .onAppear {
            controller.onWin = { lvl, score, stars in
                store.recordWin(levelId: lvl, score: score, stars: stars)
            }
            controller.load(levelId: levelId)
        }
        .onChange(of: levelId) { newId in
            controller.load(levelId: newId)
        }
        .sheet(isPresented: $showVolumeSheet) {
            VolumeControlSheet(store: store)
                .presentationDetents([.height(320)])
        }
    }

    @ViewBuilder
    private func boardContainer(world: WorldTheme, snap: GameSnapshot) -> some View {
        GeometryReader { bGeo in
            let side = floor(min(bGeo.size.width, bGeo.size.height))
            ZStack {
                // Static shadow & border sit on a sibling shape so CoreAnimation never offscreen-blurs the 60fps Metal layer
                RoundedRectangle(cornerRadius: 24, style: .continuous)
                    .fill(
                        Color(
                            red: world.boardTintRed * 0.72,
                            green: world.boardTintGreen * 0.72,
                            blue: world.boardTintBlue * 0.72
                        )
                    )
                    .frame(width: side, height: side)
                    .shadow(color: .black.opacity(0.42), radius: 14, y: 8)
                    .overlay(
                        RoundedRectangle(cornerRadius: 24, style: .continuous)
                            .stroke(Color.white.opacity(0.18), lineWidth: 1)
                    )

                BoardMetalView(scene: controller.scene, side: side)
                    .equatable()
                    .frame(width: side, height: side)
                    .clipShape(RoundedRectangle(cornerRadius: 24, style: .continuous))

                if let msg = snap.message {
                    VStack {
                        Text(msg)
                            .font(.system(size: 13, weight: .semibold))
                            .foregroundColor(Color(hex: 0xFDE68A))
                            .padding(.horizontal, 14)
                            .padding(.vertical, 6)
                            .background(Color.black.opacity(0.78))
                            .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                            .padding(.top, 10)
                        Spacer()
                    }
                    .frame(width: side, height: side)
                    .allowsHitTesting(false)
                }
            }
            .frame(width: bGeo.size.width, height: bGeo.size.height)
        }
    }

    @ViewBuilder
    private func portraitTopHUD(snap: GameSnapshot, scorePct: Double, lowMoves: Bool) -> some View {
        VStack(spacing: 8) {
            HStack {
                Button(action: onOpenMap) {
                    HStack(spacing: 4) {
                        Image(systemName: "chevron.left")
                            .font(.system(size: 15, weight: .semibold))
                        Text("Màn \(levelId)")
                            .font(.system(size: 14, weight: .semibold).monospacedDigit())
                    }
                    .foregroundColor(.white)
                    .frame(height: 42)
                    .padding(.horizontal, 12)
                    .background(Color(hex: 0x191024, alpha: 0.84))
                    .overlay(
                        RoundedRectangle(cornerRadius: 12, style: .continuous)
                            .stroke(Color.white.opacity(0.16), lineWidth: 1)
                    )
                    .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                }

                Spacer()

                HStack(spacing: 8) {
                    Text("Lượt")
                        .font(.system(size: 12))
                        .foregroundColor(.white.opacity(0.72))
                    Text("\(snap.movesLeft)")
                        .font(.system(size: 24, weight: .bold, design: .rounded).monospacedDigit())
                        .foregroundColor(lowMoves ? Color(hex: 0xFDA4AF) : .white)
                }
                .frame(height: 42)
                .padding(.horizontal, 14)
                .background(Color(hex: 0x191024, alpha: 0.84))
                .overlay(
                    RoundedRectangle(cornerRadius: 12, style: .continuous)
                        .stroke(Color.white.opacity(0.16), lineWidth: 1)
                )
                .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))

                Spacer()

                AudioBarButtons(store: store, showVolumeSheet: $showVolumeSheet)
            }

            HStack(spacing: 12) {
                VStack(alignment: .leading, spacing: 6) {
                    HStack {
                        Text("\(snap.score)")
                            .font(.system(size: 16, weight: .bold, design: .rounded).monospacedDigit())
                            .foregroundColor(.white)
                        Spacer()
                        HStack(spacing: 2) {
                            ForEach(1...3, id: \.self) { n in
                                Image(systemName: n <= snap.starsEarned ? "star.fill" : "star")
                                    .font(.system(size: 11))
                                    .foregroundColor(n <= snap.starsEarned ? Color(hex: 0xFCD34D) : .white.opacity(0.25))
                            }
                        }
                    }
                    GeometryReader { pGeo in
                        ZStack(alignment: .leading) {
                            Capsule().fill(Color.white.opacity(0.16))
                            Capsule()
                                .fill(LinearGradient(colors: [Color(hex: 0xFCD34D), Color(hex: 0xFDA4AF)], startPoint: .leading, endPoint: .trailing))
                                .frame(width: max(0, pGeo.size.width * scorePct))
                        }
                    }
                    .frame(height: 6)
                }

                Rectangle()
                    .fill(Color.white.opacity(0.16))
                    .frame(width: 1, height: 28)

                HStack(spacing: 10) {
                    ForEach(snap.goals) { g in
                        HStack(spacing: 5) {
                            GoalBadgeIcon(goal: g, size: 18)
                            if g.isDone {
                                Image(systemName: "checkmark")
                                    .font(.system(size: 13, weight: .bold))
                                    .foregroundColor(Color(hex: 0x6EE7B7))
                            } else {
                                Text("\(g.remaining)")
                                    .font(.system(size: 14, weight: .bold).monospacedDigit())
                                    .foregroundColor(.white)
                            }
                        }
                    }
                }
            }
            .padding(.horizontal, 14)
            .padding(.vertical, 9)
            .background(Color(hex: 0x191024, alpha: 0.84))
            .overlay(
                RoundedRectangle(cornerRadius: 16, style: .continuous)
                    .stroke(Color.white.opacity(0.14), lineWidth: 1)
            )
            .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
        }
    }

    @ViewBuilder
    private func portraitBottomBar(snap: GameSnapshot) -> some View {
        HStack(spacing: 8) {
            Button {
                controller.scene.triggerHint()
            } label: {
                HStack(spacing: 6) {
                    Image(systemName: "lightbulb.fill")
                        .font(.system(size: 15))
                    Text("Gợi ý")
                        .font(.system(size: 14, weight: .semibold))
                }
                .foregroundColor(Color(hex: 0xFEF3C7))
                .frame(maxWidth: .infinity)
                .frame(height: 50)
                .background(Color(hex: 0xF59E0B, alpha: snap.hintActive ? 0.36 : 0.22))
                .overlay(
                    RoundedRectangle(cornerRadius: 15, style: .continuous)
                        .stroke(Color(hex: 0xFDE68A, alpha: snap.hintActive ? 0.95 : 0.42), lineWidth: 1)
                )
                .clipShape(RoundedRectangle(cornerRadius: 15, style: .continuous))
            }

            bottomBtn(icon: "shuffle", title: "Xáo") {
                controller.scene.shuffleBoard()
            }
            bottomBtn(icon: "arrow.counterclockwise", title: "Lại") {
                controller.load(levelId: levelId)
            }
            bottomBtn(icon: "map.fill", title: "100 màn") {
                onOpenMap()
            }
        }
    }

    @ViewBuilder
    private func bottomBtn(icon: String, title: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            HStack(spacing: 5) {
                Image(systemName: icon)
                    .font(.system(size: 14, weight: .medium))
                Text(title)
                    .font(.system(size: 13, weight: .medium))
            }
            .foregroundColor(.white)
            .frame(maxWidth: .infinity)
            .frame(height: 50)
            .background(Color(hex: 0x191024, alpha: 0.84))
            .overlay(
                RoundedRectangle(cornerRadius: 15, style: .continuous)
                    .stroke(Color.white.opacity(0.14), lineWidth: 1)
            )
            .clipShape(RoundedRectangle(cornerRadius: 15, style: .continuous))
        }
    }

    @ViewBuilder
    private func landscapeLeftRail(world: WorldTheme, snap: GameSnapshot, scorePct: Double, lowMoves: Bool) -> some View {
        VStack(spacing: 10) {
            Button(action: onOpenMap) {
                HStack(spacing: 6) {
                    Image(systemName: "chevron.left")
                        .font(.system(size: 14, weight: .semibold))
                    Text(world.name)
                        .font(.system(size: 13, weight: .semibold))
                        .lineLimit(1)
                }
                .foregroundColor(.white)
                .frame(maxWidth: .infinity)
                .frame(height: 42)
                .background(Color(hex: 0x191024, alpha: 0.84))
                .overlay(RoundedRectangle(cornerRadius: 12).stroke(Color.white.opacity(0.16), lineWidth: 1))
                .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
            }

            VStack(alignment: .leading, spacing: 8) {
                HStack {
                    Text("Màn \(levelId)")
                    Spacer()
                    Text("Lượt còn lại")
                }
                .font(.system(size: 11))
                .foregroundColor(.white.opacity(0.7))

                HStack(alignment: .firstTextBaseline) {
                    Text("\(snap.score)")
                        .font(.system(size: 18, weight: .bold, design: .rounded).monospacedDigit())
                        .foregroundColor(.white)
                    Spacer()
                    Text("\(snap.movesLeft)")
                        .font(.system(size: 28, weight: .bold, design: .rounded).monospacedDigit())
                        .foregroundColor(lowMoves ? Color(hex: 0xFDA4AF) : .white)
                }

                GeometryReader { pGeo in
                    ZStack(alignment: .leading) {
                        Capsule().fill(Color.white.opacity(0.16))
                        Capsule()
                            .fill(LinearGradient(colors: [Color(hex: 0xFCD34D), Color(hex: 0xFDA4AF)], startPoint: .leading, endPoint: .trailing))
                            .frame(width: max(0, pGeo.size.width * scorePct))
                    }
                }
                .frame(height: 6)

                HStack {
                    Text("Tiến độ sao")
                        .font(.system(size: 11))
                        .foregroundColor(.white.opacity(0.7))
                    Spacer()
                    HStack(spacing: 2) {
                        ForEach(1...3, id: \.self) { n in
                            Image(systemName: n <= snap.starsEarned ? "star.fill" : "star")
                                .font(.system(size: 11))
                                .foregroundColor(n <= snap.starsEarned ? Color(hex: 0xFCD34D) : .white.opacity(0.25))
                        }
                    }
                }
            }
            .padding(12)
            .background(Color(hex: 0x191024, alpha: 0.84))
            .overlay(RoundedRectangle(cornerRadius: 16).stroke(Color.white.opacity(0.14), lineWidth: 1))
            .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))

            VStack(alignment: .leading, spacing: 8) {
                Text("Mục tiêu")
                    .font(.system(size: 12, weight: .medium))
                    .foregroundColor(.white.opacity(0.75))

                ForEach(snap.goals) { g in
                    HStack {
                        GoalBadgeIcon(goal: g, size: 17)
                        Text(goalLabel(g.type))
                            .font(.system(size: 12))
                            .foregroundColor(.white.opacity(0.85))
                        Spacer()
                        if g.isDone {
                            Image(systemName: "checkmark")
                                .font(.system(size: 13, weight: .bold))
                                .foregroundColor(Color(hex: 0x6EE7B7))
                        } else {
                            Text("\(g.remaining)")
                                .font(.system(size: 14, weight: .bold).monospacedDigit())
                                .foregroundColor(.white)
                        }
                    }
                }
            }
            .padding(12)
            .background(Color(hex: 0x191024, alpha: 0.84))
            .overlay(RoundedRectangle(cornerRadius: 16).stroke(Color.white.opacity(0.14), lineWidth: 1))
            .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))

            Spacer()
        }
    }

    @ViewBuilder
    private func landscapeRightRail(snap: GameSnapshot) -> some View {
        VStack(spacing: 8) {
            Button {
                showVolumeSheet = true
            } label: {
                Image(systemName: "slider.horizontal.3")
                    .font(.system(size: 16, weight: .semibold))
                    .foregroundColor(.white)
                    .frame(maxWidth: .infinity)
                    .frame(height: 42)
                    .background(Color(hex: 0x191024, alpha: 0.84))
                    .overlay(RoundedRectangle(cornerRadius: 12).stroke(Color.white.opacity(0.14), lineWidth: 1))
                    .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
            }

            Button {
                store.toggleMusic()
            } label: {
                Image(systemName: "music.note")
                    .font(.system(size: 16, weight: .semibold))
                    .foregroundColor(store.effectiveMusicPercent > 0 ? .white : .white.opacity(0.4))
                    .frame(maxWidth: .infinity)
                    .frame(height: 42)
                    .background(Color(hex: 0x191024, alpha: 0.84))
                    .overlay(RoundedRectangle(cornerRadius: 12).stroke(Color.white.opacity(0.14), lineWidth: 1))
                    .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
            }

            Button {
                store.toggleSfx()
            } label: {
                Image(systemName: store.effectiveSfxPercent > 0 ? "speaker.wave.2.fill" : "speaker.slash.fill")
                    .font(.system(size: 16, weight: .semibold))
                    .foregroundColor(store.effectiveSfxPercent > 0 ? .white : .white.opacity(0.4))
                    .frame(maxWidth: .infinity)
                    .frame(height: 42)
                    .background(Color(hex: 0x191024, alpha: 0.84))
                    .overlay(RoundedRectangle(cornerRadius: 12).stroke(Color.white.opacity(0.14), lineWidth: 1))
                    .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
            }

            Spacer()

            Button {
                controller.scene.triggerHint()
            } label: {
                VStack(spacing: 3) {
                    Image(systemName: "lightbulb.fill").font(.system(size: 16))
                    Text("Gợi ý").font(.system(size: 11, weight: .semibold))
                }
                .foregroundColor(Color(hex: 0xFEF3C7))
                .frame(maxWidth: .infinity)
                .frame(height: 54)
                .background(Color(hex: 0xF59E0B, alpha: snap.hintActive ? 0.36 : 0.22))
                .overlay(RoundedRectangle(cornerRadius: 14).stroke(Color(hex: 0xFDE68A, alpha: snap.hintActive ? 0.95 : 0.42), lineWidth: 1))
                .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
            }

            Button {
                controller.scene.shuffleBoard()
            } label: {
                VStack(spacing: 3) {
                    Image(systemName: "shuffle").font(.system(size: 15))
                    Text("Xáo").font(.system(size: 11, weight: .medium))
                }
                .foregroundColor(.white)
                .frame(maxWidth: .infinity)
                .frame(height: 50)
                .background(Color(hex: 0x191024, alpha: 0.84))
                .overlay(RoundedRectangle(cornerRadius: 14).stroke(Color.white.opacity(0.14), lineWidth: 1))
                .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
            }

            Button {
                controller.load(levelId: levelId)
            } label: {
                VStack(spacing: 3) {
                    Image(systemName: "arrow.counterclockwise").font(.system(size: 15))
                    Text("Lại").font(.system(size: 11, weight: .medium))
                }
                .foregroundColor(.white)
                .frame(maxWidth: .infinity)
                .frame(height: 50)
                .background(Color(hex: 0x191024, alpha: 0.84))
                .overlay(RoundedRectangle(cornerRadius: 14).stroke(Color.white.opacity(0.14), lineWidth: 1))
                .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
            }
        }
    }

    @ViewBuilder
    private func roundModal(snap: GameSnapshot) -> some View {
        let won = snap.status == .won
        let hasNext = levelId < LevelRepository.totalLevels
        let best = max(snap.score, store.progress[levelId]?.bestScore ?? 0)

        ZStack {
            Color.black.opacity(0.62).ignoresSafeArea()

            VStack(spacing: 16) {
                Text("Màn \(levelId)")
                    .font(.system(size: 13, weight: .medium).monospacedDigit())
                    .foregroundColor(.white.opacity(0.75))

                Text(won ? "Hoàn thành!" : "Hết lượt rồi")
                    .font(.system(size: 26, weight: .bold, design: .rounded))
                    .foregroundColor(.white)

                HStack(spacing: 14) {
                    ForEach(1...3, id: \.self) { n in
                        Image(systemName: (won && n <= snap.starsEarned) ? "star.fill" : "star")
                            .font(.system(size: 34))
                            .foregroundColor((won && n <= snap.starsEarned) ? Color(hex: 0xFCD34D) : .white.opacity(0.22))
                    }
                }
                .padding(.vertical, 6)

                HStack(spacing: 24) {
                    VStack(spacing: 2) {
                        Text("Điểm").font(.system(size: 12)).foregroundColor(.white.opacity(0.65))
                        Text("\(snap.score)")
                            .font(.system(size: 20, weight: .bold, design: .rounded).monospacedDigit())
                            .foregroundColor(.white)
                    }
                    Rectangle().fill(Color.white.opacity(0.16)).frame(width: 1, height: 32)
                    VStack(spacing: 2) {
                        Text("Kỷ lục").font(.system(size: 12)).foregroundColor(.white.opacity(0.65))
                        Text("\(best)")
                            .font(.system(size: 20, weight: .bold, design: .rounded).monospacedDigit())
                            .foregroundColor(Color(hex: 0xFDE68A))
                    }
                }
                .padding(.vertical, 10)
                .frame(maxWidth: .infinity)
                .overlay(Rectangle().frame(height: 1).foregroundColor(.white.opacity(0.12)), alignment: .top)
                .overlay(Rectangle().frame(height: 1).foregroundColor(.white.opacity(0.12)), alignment: .bottom)

                VStack(spacing: 10) {
                    if won && hasNext {
                        Button {
                            onSelectLevel(levelId + 1)
                        } label: {
                            HStack(spacing: 8) {
                                Image(systemName: "play.fill")
                                Text("Sang màn \(levelId + 1)")
                            }
                            .font(.system(size: 15, weight: .semibold))
                            .foregroundColor(.white)
                            .frame(maxWidth: .infinity)
                            .frame(height: 48)
                            .background(LinearGradient(colors: [Color(hex: 0xE83A5D), Color(hex: 0xC81E4C)], startPoint: .leading, endPoint: .trailing))
                            .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                        }
                    } else {
                        Button {
                            controller.load(levelId: levelId)
                        } label: {
                            HStack(spacing: 8) {
                                Image(systemName: "arrow.counterclockwise")
                                Text(won ? "Chơi lại màn 100" : "Thử lại màn này")
                            }
                            .font(.system(size: 15, weight: .semibold))
                            .foregroundColor(.white)
                            .frame(maxWidth: .infinity)
                            .frame(height: 48)
                            .background(LinearGradient(colors: [Color(hex: 0xE83A5D), Color(hex: 0xC81E4C)], startPoint: .leading, endPoint: .trailing))
                            .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                        }
                    }

                    HStack(spacing: 10) {
                        if won && hasNext {
                            Button {
                                controller.load(levelId: levelId)
                            } label: {
                                HStack(spacing: 5) {
                                    Image(systemName: "arrow.counterclockwise")
                                    Text("Chơi lại")
                                }
                                .font(.system(size: 14, weight: .medium))
                                .foregroundColor(.white)
                                .frame(maxWidth: .infinity)
                                .frame(height: 44)
                                .background(Color.white.opacity(0.14))
                                .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                            }
                        }

                        Button(action: onOpenMap) {
                            HStack(spacing: 5) {
                                Image(systemName: "map.fill")
                                Text("Bản đồ 100 màn")
                            }
                            .font(.system(size: 14, weight: .medium))
                            .foregroundColor(.white)
                            .frame(maxWidth: .infinity)
                            .frame(height: 44)
                            .background(Color.white.opacity(0.14))
                            .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                        }
                    }
                }
            }
            .padding(22)
            .frame(maxWidth: 340)
            .background(Color(hex: 0x1E112A, alpha: 0.96))
            .overlay(RoundedRectangle(cornerRadius: 24).stroke(Color.white.opacity(0.16), lineWidth: 1))
            .clipShape(RoundedRectangle(cornerRadius: 24, style: .continuous))
            .padding(.horizontal, 20)
        }
    }

    private func goalLabel(_ type: GoalType) -> String {
        switch type {
        case .ice: return "Phá băng"
        case .frosting: return "Phá đá đường"
        case .score: return "Điểm"
        case .color: return "Thu thập"
        }
    }
}

private struct GoalBadgeIcon: View {
    let goal: GoalProgress
    let size: CGFloat

    var body: some View {
        switch goal.type {
        case .score:
            Image(systemName: "star.fill")
                .font(.system(size: size * 0.85))
                .foregroundColor(Color(hex: 0xFCD34D))
        case .ice:
            RoundedRectangle(cornerRadius: 4, style: .continuous)
                .fill(Color(hex: 0x7DD3FC, alpha: 0.55))
                .overlay(RoundedRectangle(cornerRadius: 4).stroke(Color(hex: 0xE0F2FE), lineWidth: 1.5))
                .frame(width: size, height: size)
        case .frosting:
            RoundedRectangle(cornerRadius: 4, style: .continuous)
                .fill(Color(hex: 0xEFE2CE))
                .overlay(RoundedRectangle(cornerRadius: 4).stroke(Color(hex: 0xA68A6E), lineWidth: 1.5))
                .frame(width: size, height: size)
        case .color:
            let col = goal.color ?? .strawberry
            Circle()
                .fill(Color(hex: col.primaryHex))
                .overlay(Circle().stroke(Color(hex: col.lightHex), lineWidth: 1.5))
                .frame(width: size, height: size)
        }
    }
}

@MainActor
private final class GameSceneController: ObservableObject {
    let scene: Match3Scene
    @Published var snapshot: GameSnapshot
    var onWin: ((Int, Int, Int) -> Void)?
    private var reportedWinLevelId: Int?

    init() {
        let initial = LevelRepository.level(1)
        self.snapshot = GameSnapshot(
            levelId: 1,
            score: 0,
            movesLeft: initial.moves,
            starsEarned: 0,
            starThresholds: initial.starThresholds,
            goals: initial.goals.map { GoalProgress(type: $0.type, target: $0.target, current: 0, color: $0.color) },
            combo: 0,
            status: .playing,
            hintActive: false,
            shuffling: false,
            message: nil
        )
        self.scene = Match3Scene(size: CGSize(width: 360, height: 360))
        self.scene.onSnapshot = { [weak self] snap in
            guard let self else { return }
            self.snapshot = snap
            if snap.status == .won && self.reportedWinLevelId != snap.levelId {
                self.reportedWinLevelId = snap.levelId
                self.onWin?(snap.levelId, snap.score, max(1, snap.starsEarned))
            }
        }
    }

    func load(levelId: Int) {
        reportedWinLevelId = nil
        scene.loadLevel(LevelRepository.level(levelId))
    }
}

private struct BoardMetalView: View, Equatable {
    let scene: Match3Scene
    let side: CGFloat

    static func == (lhs: BoardMetalView, rhs: BoardMetalView) -> Bool {
        lhs.scene === rhs.scene && lhs.side == rhs.side
    }

    var body: some View {
        SpriteView(
            scene: scene,
            preferredFramesPerSecond: 60,
            options: [.shouldCullNonVisibleNodes, .ignoresSiblingOrder]
        )
        .frame(width: side, height: side)
    }
}

