import SwiftUI

struct HomeView: View {
    @ObservedObject var store: GameStore
    let onPlay: (Int) -> Void
    let onOpenMap: () -> Void

    @State private var showVolumeSheet = false

    var body: some View {
        let world = LevelRepository.world(for: store.lastLevelId)

        GeometryReader { geo in
            let isLandscape = geo.size.width > geo.size.height

            ZStack {
                Image(world.imageName)
                    .resizable()
                    .scaledToFill()
                    .frame(width: geo.size.width, height: geo.size.height)
                    .clipped()
                    .ignoresSafeArea()

                RadialGradient(
                    colors: [
                        Color(red: 42.0 / 255, green: 18.0 / 255, blue: 46.0 / 255, opacity: 0.25),
                        Color(red: 22.0 / 255, green: 10.0 / 255, blue: 28.0 / 255, opacity: 0.76),
                    ],
                    center: .center,
                    startRadius: 20,
                    endRadius: max(geo.size.width, geo.size.height) * 0.75
                )
                .ignoresSafeArea()

                VStack(spacing: 0) {
                    // Top bar with 0-100% volume & toggles
                    HStack {
                        Spacer()
                        AudioBarButtons(store: store, showVolumeSheet: $showVolumeSheet)
                    }
                    .padding(.horizontal, 16)
                    .padding(.top, 8)

                    Spacer()

                    if isLandscape {
                        HStack(alignment: .center, spacing: 44) {
                            brandBlock(iconSize: 82)
                            actionColumn(maxWidth: 290)
                        }
                        .padding(.horizontal, 24)
                    } else {
                        VStack(spacing: 26) {
                            brandBlock(iconSize: 96)
                            actionColumn(maxWidth: 300)
                        }
                        .padding(.horizontal, 24)
                    }

                    Spacer()
                }
                .frame(width: geo.size.width, height: geo.size.height)
            }
        }
        .sheet(isPresented: $showVolumeSheet) {
            VolumeControlSheet(store: store)
                .presentationDetents([.height(320)])
        }
    }

    @ViewBuilder
    private func brandBlock(iconSize: CGFloat) -> some View {
        VStack(spacing: 14) {
            Image("HomeCandyIcon")
                .resizable()
                .scaledToFill()
                .frame(width: iconSize, height: iconSize)
                .clipShape(RoundedRectangle(cornerRadius: iconSize * 0.26, style: .continuous))
                .overlay(
                    RoundedRectangle(cornerRadius: iconSize * 0.26, style: .continuous)
                        .stroke(Color.white.opacity(0.28), lineWidth: 1.5)
                )
                .shadow(color: .black.opacity(0.45), radius: 14, y: 8)

            Text("Kẹo Ngọt Saga")
                .font(.system(size: 36, weight: .bold, design: .rounded))
                .foregroundColor(.white)
                .shadow(color: .black.opacity(0.45), radius: 8, y: 4)
        }
    }

    @ViewBuilder
    private func actionColumn(maxWidth: CGFloat) -> some View {
        VStack(spacing: 12) {
            Button {
                NativeAudioEngine.shared.ensureRunningAndPlayMusic()
                onPlay(store.lastLevelId)
            } label: {
                HStack(spacing: 10) {
                    Image(systemName: "play.fill")
                        .font(.system(size: 18))
                    Text(store.lastLevelId > 1 ? "Chơi tiếp màn \(store.lastLevelId)" : "Bắt đầu màn 1")
                        .font(.system(size: 17, weight: .semibold))
                }
                .foregroundColor(.white)
                .frame(maxWidth: .infinity)
                .frame(height: 54)
                .background(
                    LinearGradient(
                        colors: [Color(hex: 0xE83A5D), Color(hex: 0xC81E4C)],
                        startPoint: .leading,
                        endPoint: .trailing
                    )
                )
                .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
                .shadow(color: Color(hex: 0x881337, alpha: 0.45), radius: 10, y: 6)
            }

            Button {
                NativeAudioEngine.shared.ensureRunningAndPlayMusic()
                onOpenMap()
            } label: {
                HStack(spacing: 10) {
                    Image(systemName: "map.fill")
                        .font(.system(size: 17))
                    Text("Chọn 100 màn chơi")
                        .font(.system(size: 16, weight: .medium))
                }
                .foregroundColor(.white)
                .frame(maxWidth: .infinity)
                .frame(height: 50)
                .background(Color(hex: 0x191024, alpha: 0.84))
                .overlay(
                    RoundedRectangle(cornerRadius: 16, style: .continuous)
                        .stroke(Color.white.opacity(0.16), lineWidth: 1)
                )
                .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
            }
        }
        .frame(maxWidth: maxWidth)
    }
}
