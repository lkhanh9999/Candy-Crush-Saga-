import SwiftUI

struct LevelMapView: View {
    @ObservedObject var store: GameStore
    let onSelectLevel: (Int) -> Void
    let onBack: () -> Void

    @State private var selectedWorldId: Int
    @State private var showVolumeSheet = false

    init(store: GameStore, onSelectLevel: @escaping (Int) -> Void, onBack: @escaping () -> Void) {
        self.store = store
        self.onSelectLevel = onSelectLevel
        self.onBack = onBack
        _selectedWorldId = State(initialValue: LevelRepository.world(for: store.lastLevelId).id)
    }

    var body: some View {
        let world = LevelRepository.worlds.first(where: { $0.id == selectedWorldId }) ?? LevelRepository.worlds[0]
        let worldLevels = LevelRepository.allLevels.filter { $0.worldId == selectedWorldId }
        let totalStars = store.progress.values.reduce(0) { $0 + $1.stars }
        let completedCount = store.progress.values.filter { $0.stars > 0 }.count
        let worldStars = worldLevels.reduce(0) { $0 + (store.progress[$1.id]?.stars ?? 0) }

        GeometryReader { geo in
            let isLandscape = geo.size.width > geo.size.height
            let columns = Array(
                repeating: GridItem(.flexible(), spacing: 10),
                count: isLandscape ? 5 : 4
            )

            ZStack {
                Image(world.imageName)
                    .resizable()
                    .scaledToFill()
                    .frame(width: geo.size.width, height: geo.size.height)
                    .clipped()
                    .ignoresSafeArea()

                LinearGradient(
                    colors: [
                        Color(red: 18.0 / 255, green: 10.0 / 255, blue: 26.0 / 255, opacity: 0.56),
                        Color(red: 14.0 / 255, green: 8.0 / 255, blue: 22.0 / 255, opacity: 0.80),
                    ],
                    startPoint: .top,
                    endPoint: .bottom
                )
                .ignoresSafeArea()

                VStack(spacing: 10) {
                    // Header
                    HStack {
                        Button(action: onBack) {
                            HStack(spacing: 4) {
                                Image(systemName: "chevron.left")
                                    .font(.system(size: 16, weight: .semibold))
                                if isLandscape {
                                    Text("Trang chủ")
                                        .font(.system(size: 14, weight: .medium))
                                }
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

                        VStack(spacing: 2) {
                            Text("Bản đồ 100 màn")
                                .font(.system(size: 18, weight: .bold, design: .rounded))
                                .foregroundColor(.white)
                            HStack(spacing: 6) {
                                Text("\(completedCount)/100 màn")
                                Text("·")
                                HStack(spacing: 3) {
                                    Image(systemName: "star.fill")
                                        .font(.system(size: 10))
                                        .foregroundColor(Color(hex: 0xFCD34D))
                                    Text("\(totalStars)/300")
                                }
                            }
                            .font(.system(size: 12).monospacedDigit())
                            .foregroundColor(.white.opacity(0.82))
                        }

                        Spacer()

                        AudioBarButtons(store: store, showVolumeSheet: $showVolumeSheet)
                    }
                    .padding(.horizontal, 16)
                    .padding(.top, 6)

                    // World Selector Pills
                    ScrollView(.horizontal, showsIndicators: false) {
                        HStack(spacing: 8) {
                            ForEach(LevelRepository.worlds) { w in
                                let active = w.id == selectedWorldId
                                Button {
                                    selectedWorldId = w.id
                                } label: {
                                    HStack(spacing: 6) {
                                        Text(w.name)
                                            .font(.system(size: 13, weight: .semibold))
                                        Text("\(w.levelStart)–\(w.levelEnd)")
                                            .font(.system(size: 11).monospacedDigit())
                                            .opacity(0.75)
                                    }
                                    .foregroundColor(active ? Color(hex: 0x230E26) : .white)
                                    .frame(height: 40)
                                    .padding(.horizontal, 14)
                                    .background(active ? Color.white : Color(hex: 0x191024, alpha: 0.84))
                                    .overlay(
                                        RoundedRectangle(cornerRadius: 12, style: .continuous)
                                            .stroke(Color.white.opacity(active ? 0 : 0.16), lineWidth: 1)
                                    )
                                    .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                                }
                            }
                        }
                        .padding(.horizontal, 16)
                    }

                    // Level Grid
                    ScrollView {
                        VStack(alignment: .leading, spacing: 12) {
                            HStack {
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(world.name)
                                        .font(.system(size: 17, weight: .bold, design: .rounded))
                                        .foregroundColor(.white)
                                    Text("\(world.subtitle) · Tất cả màn đều sẵn sàng chơi")
                                        .font(.system(size: 12))
                                        .foregroundColor(.white.opacity(0.74))
                                }
                                Spacer()
                                HStack(spacing: 4) {
                                    Image(systemName: "star.fill")
                                        .font(.system(size: 13))
                                        .foregroundColor(Color(hex: 0xFCD34D))
                                    Text("\(worldStars)/60")
                                        .font(.system(size: 14, weight: .bold).monospacedDigit())
                                        .foregroundColor(Color(hex: 0xFDE68A))
                                }
                            }
                            .padding(.horizontal, 4)

                            LazyVGrid(columns: columns, spacing: 10) {
                                ForEach(worldLevels) { lvl in
                                    let stars = store.progress[lvl.id]?.stars ?? 0
                                    let isCurrent = lvl.id == store.lastLevelId

                                    Button {
                                        onSelectLevel(lvl.id)
                                    } label: {
                                        VStack(spacing: 5) {
                                            Text("\(lvl.id)")
                                                .font(.system(size: 18, weight: .bold, design: .rounded).monospacedDigit())
                                                .foregroundColor(.white)

                                            HStack(spacing: 2) {
                                                ForEach(1...3, id: \.self) { n in
                                                    Image(systemName: n <= stars ? "star.fill" : "star")
                                                        .font(.system(size: 10))
                                                        .foregroundColor(
                                                            n <= stars ? Color(hex: 0xFCD34D) : .white.opacity(0.28)
                                                        )
                                                }
                                            }
                                        }
                                        .frame(maxWidth: .infinity)
                                        .frame(height: 66)
                                        .background(
                                            isCurrent
                                                ? Color.white.opacity(0.24)
                                                : (stars > 0 ? Color.white.opacity(0.14) : Color.black.opacity(0.35))
                                        )
                                        .overlay(
                                            RoundedRectangle(cornerRadius: 14, style: .continuous)
                                                .stroke(
                                                    isCurrent ? Color(hex: 0xFCD34D) : Color.white.opacity(stars > 0 ? 0.25 : 0.14),
                                                    lineWidth: isCurrent ? 1.5 : 1
                                                )
                                        )
                                        .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                                    }
                                }
                            }
                        }
                        .padding(.horizontal, 16)
                        .padding(.bottom, 24)
                    }
                }
            }
        }
        .sheet(isPresented: $showVolumeSheet) {
            VolumeControlSheet(store: store)
                .presentationDetents([.height(320)])
        }
    }
}
