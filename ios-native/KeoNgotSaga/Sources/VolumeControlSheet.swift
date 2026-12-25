import SwiftUI

struct VolumeControlSheet: View {
    @ObservedObject var store: GameStore
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        ZStack {
            Color(hex: 0x1A0B1D).ignoresSafeArea()

            VStack(spacing: 22) {
                HStack {
                    Text("Âm lượng")
                        .font(.system(size: 22, weight: .bold, design: .rounded))
                        .foregroundColor(.white)
                    Spacer()
                    Button {
                        dismiss()
                    } label: {
                        Image(systemName: "xmark")
                            .font(.system(size: 15, weight: .semibold))
                            .foregroundColor(.white.opacity(0.8))
                            .frame(width: 36, height: 36)
                            .background(Color.white.opacity(0.12))
                            .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
                    }
                }

                VStack(spacing: 18) {
                    VolumeSliderRow(
                        icon: "music.note",
                        title: "Nhạc nền",
                        tint: Color(hex: 0xFCD34D),
                        value: Binding(
                            get: { Double(store.effectiveMusicPercent) },
                            set: { store.setMusicVolume($0) }
                        )
                    )

                    VolumeSliderRow(
                        icon: "speaker.wave.2.fill",
                        title: "Hiệu ứng âm thanh",
                        tint: Color(hex: 0x7DD3FC),
                        value: Binding(
                            get: { Double(store.effectiveSfxPercent) },
                            set: { store.setSfxVolume($0) }
                        )
                    )
                }
                .padding(16)
                .background(Color.white.opacity(0.08))
                .clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous))

                Button {
                    dismiss()
                } label: {
                    Text("Xong")
                        .font(.system(size: 16, weight: .semibold))
                        .foregroundColor(Color(hex: 0x230E26))
                        .frame(maxWidth: .infinity)
                        .frame(height: 46)
                        .background(Color.white)
                        .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                }
            }
            .padding(24)
        }
    }
}

struct VolumeSliderRow: View {
    let icon: String
    let title: String
    let tint: Color
    @Binding var value: Double

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Label(title, systemImage: icon)
                    .font(.system(size: 15, weight: .medium))
                    .foregroundColor(.white.opacity(0.92))
                Spacer()
                Text("\(Int(value.rounded()))%")
                    .font(.system(size: 15, weight: .bold).monospacedDigit())
                    .foregroundColor(tint)
            }
            Slider(value: $value, in: 0...100, step: 1)
                .tint(Color(hex: 0xE83A5D))
        }
    }
}

struct AudioBarButtons: View {
    @ObservedObject var store: GameStore
    @Binding var showVolumeSheet: Bool

    var body: some View {
        HStack(spacing: 8) {
            Button {
                showVolumeSheet = true
            } label: {
                HStack(spacing: 5) {
                    Image(systemName: "slider.horizontal.3")
                        .font(.system(size: 14, weight: .semibold))
                    Text("\(Int((store.effectiveMusicPercent + store.effectiveSfxPercent) / 2))%")
                        .font(.system(size: 12, weight: .semibold).monospacedDigit())
                }
                .foregroundColor(.white)
                .frame(height: 42)
                .padding(.horizontal, 11)
                .background(Color(hex: 0x191024, alpha: 0.84))
                .overlay(
                    RoundedRectangle(cornerRadius: 12, style: .continuous)
                        .stroke(Color.white.opacity(0.16), lineWidth: 1)
                )
                .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
            }

            Button {
                store.toggleMusic()
            } label: {
                Image(systemName: "music.note")
                    .font(.system(size: 16, weight: .semibold))
                    .foregroundColor(store.effectiveMusicPercent > 0 ? .white : .white.opacity(0.4))
                    .frame(width: 42, height: 42)
                    .background(Color(hex: 0x191024, alpha: 0.84))
                    .overlay(
                        RoundedRectangle(cornerRadius: 12, style: .continuous)
                            .stroke(Color.white.opacity(0.16), lineWidth: 1)
                    )
                    .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
            }

            Button {
                store.toggleSfx()
            } label: {
                Image(systemName: store.effectiveSfxPercent > 0 ? "speaker.wave.2.fill" : "speaker.slash.fill")
                    .font(.system(size: 16, weight: .semibold))
                    .foregroundColor(store.effectiveSfxPercent > 0 ? .white : .white.opacity(0.4))
                    .frame(width: 42, height: 42)
                    .background(Color(hex: 0x191024, alpha: 0.84))
                    .overlay(
                        RoundedRectangle(cornerRadius: 12, style: .continuous)
                            .stroke(Color.white.opacity(0.16), lineWidth: 1)
                    )
                    .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
            }
        }
    }
}
