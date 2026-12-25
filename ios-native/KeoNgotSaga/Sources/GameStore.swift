import Foundation
import Combine

@MainActor
final class GameStore: ObservableObject {
    @Published var progress: [Int: ProgressEntry] = [:]
    @Published var lastLevelId: Int = 1
    @Published var musicVolume: Double = 80
    @Published var sfxVolume: Double = 85
    @Published var musicEnabled: Bool = true
    @Published var sfxEnabled: Bool = true

    private let progressKey = "keo_ngot_progress_v1"
    private let lastLevelKey = "keo_ngot_last_level_v1"
    private let musicVolKey = "keo_ngot_music_vol_v1"
    private let sfxVolKey = "keo_ngot_sfx_vol_v1"
    private let musicOnKey = "keo_ngot_music_on_v1"
    private let sfxOnKey = "keo_ngot_sfx_on_v1"

    init() {
        load()
        applyAudio()
    }

    var effectiveMusicPercent: Int {
        musicEnabled ? Int(musicVolume.rounded()) : 0
    }

    var effectiveSfxPercent: Int {
        sfxEnabled ? Int(sfxVolume.rounded()) : 0
    }

    func toggleMusic() {
        musicEnabled.toggle()
        if musicEnabled && musicVolume <= 0 {
            musicVolume = 75
        }
        saveAudio()
        applyAudio()
    }

    func toggleSfx() {
        sfxEnabled.toggle()
        if sfxEnabled && sfxVolume <= 0 {
            sfxVolume = 80
        }
        saveAudio()
        applyAudio()
    }

    func setMusicVolume(_ value: Double) {
        let clamped = max(0, min(100, value.rounded()))
        musicVolume = clamped
        musicEnabled = clamped > 0
        saveAudio()
        applyAudio()
    }

    func setSfxVolume(_ value: Double) {
        let clamped = max(0, min(100, value.rounded()))
        sfxVolume = clamped
        sfxEnabled = clamped > 0
        saveAudio()
        applyAudio()
    }

    func setLastLevel(_ id: Int) {
        lastLevelId = max(1, min(LevelRepository.totalLevels, id))
        UserDefaults.standard.set(lastLevelId, forKey: lastLevelKey)
    }

    func recordWin(levelId: Int, score: Int, stars: Int) {
        let prev = progress[levelId]
        let updated = ProgressEntry(
            stars: max(prev?.stars ?? 0, stars),
            bestScore: max(prev?.bestScore ?? 0, score)
        )
        progress[levelId] = updated
        if let encoded = try? JSONEncoder().encode(progress) {
            UserDefaults.standard.set(encoded, forKey: progressKey)
        }
        if levelId < LevelRepository.totalLevels {
            setLastLevel(levelId + 1)
        }
    }

    private func applyAudio() {
        NativeAudioEngine.shared.configure(
            musicPercent: effectiveMusicPercent,
            sfxPercent: effectiveSfxPercent
        )
    }

    private func saveAudio() {
        let d = UserDefaults.standard
        d.set(musicVolume, forKey: musicVolKey)
        d.set(sfxVolume, forKey: sfxVolKey)
        d.set(musicEnabled, forKey: musicOnKey)
        d.set(sfxEnabled, forKey: sfxOnKey)
    }

    private func load() {
        let d = UserDefaults.standard
        if let data = d.data(forKey: progressKey),
           let decoded = try? JSONDecoder().decode([Int: ProgressEntry].self, from: data) {
            progress = decoded
        }
        let savedLvl = d.integer(forKey: lastLevelKey)
        if savedLvl >= 1 && savedLvl <= LevelRepository.totalLevels {
            lastLevelId = savedLvl
        }
        if d.object(forKey: musicVolKey) != nil {
            musicVolume = max(0, min(100, d.double(forKey: musicVolKey)))
        }
        if d.object(forKey: sfxVolKey) != nil {
            sfxVolume = max(0, min(100, d.double(forKey: sfxVolKey)))
        }
        if d.object(forKey: musicOnKey) != nil {
            musicEnabled = d.bool(forKey: musicOnKey)
        }
        if d.object(forKey: sfxOnKey) != nil {
            sfxEnabled = d.bool(forKey: sfxOnKey)
        }
    }
}
