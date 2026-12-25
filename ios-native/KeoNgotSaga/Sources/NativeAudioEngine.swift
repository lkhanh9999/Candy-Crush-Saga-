import AVFoundation
import Foundation

/// Ultra-low-power native AVAudioEngine synthesizer.
/// Pre-bakes a seamless calming ambient loop and crisp SFX into PCM memory buffers once,
/// avoiding continuous real-time oscillator CPU drain so iPhone 11 Pro Max stays cool.
final class NativeAudioEngine {
    static let shared = NativeAudioEngine()

    private let engine = AVAudioEngine()
    private let musicMixer = AVAudioMixerNode()
    private let sfxMixer = AVAudioMixerNode()
    private let musicPlayer = AVAudioPlayerNode()
    private var sfxPlayers: [AVAudioPlayerNode] = []
    private var nextSfxIndex = 0

    private let sampleRate: Double = 44100.0
    private lazy var format = AVAudioFormat(standardFormatWithSampleRate: sampleRate, channels: 2)!

    private var musicBuffer: AVAudioPCMBuffer?
    private var sfxBuffers: [String: AVAudioPCMBuffer] = [:]
    private var isSetup = false
    private var isPrepared = false

    private var musicGain: Float = 0.28
    private var sfxGain: Float = 0.55

    private init() {
        setupSessionAndGraph()
        DispatchQueue.global(qos: .utility).async { [weak self] in
            self?.buildBuffers()
        }
    }

    private func setupSessionAndGraph() {
        let session = AVAudioSession.sharedInstance()
        try? session.setCategory(.ambient, mode: .default, options: [.mixWithOthers])
        try? session.setActive(true)

        engine.attach(musicMixer)
        engine.attach(sfxMixer)
        engine.attach(musicPlayer)

        engine.connect(musicPlayer, to: musicMixer, format: format)
        engine.connect(musicMixer, to: engine.mainMixerNode, format: format)
        engine.connect(sfxMixer, to: engine.mainMixerNode, format: format)

        // Pool of 6 reusable SFX players so combos overlap cleanly with zero allocation
        for _ in 0..<6 {
            let p = AVAudioPlayerNode()
            engine.attach(p)
            engine.connect(p, to: sfxMixer, format: format)
            sfxPlayers.append(p)
        }

        musicMixer.outputVolume = musicGain
        sfxMixer.outputVolume = sfxGain
        engine.prepare()
        isSetup = true
    }

    func configure(musicPercent: Int, sfxPercent: Int) {
        let m = Float(max(0, min(100, musicPercent))) / 100.0
        let s = Float(max(0, min(100, sfxPercent))) / 100.0
        musicGain = 0.34 * m
        sfxGain = 0.65 * s

        DispatchQueue.main.async { [weak self] in
            guard let self else { return }
            self.musicMixer.outputVolume = self.musicGain
            self.sfxMixer.outputVolume = self.sfxGain
            if m > 0 {
                self.ensureRunningAndPlayMusic()
            } else if self.musicPlayer.isPlaying {
                self.musicPlayer.pause()
            }
        }
    }

    func ensureRunningAndPlayMusic() {
        guard isSetup else { return }
        if !engine.isRunning {
            try? engine.start()
        }
        guard musicGain > 0, isPrepared, let buf = musicBuffer else { return }
        if !musicPlayer.isPlaying {
            musicPlayer.scheduleBuffer(buf, at: nil, options: .loops)
            musicPlayer.play()
        }
    }

    private func buildBuffers() {
        // 1. Seamless 4-chord ambient kalimba loop (16 beats @ 0.68s = 10.88s * 2 = 21.76s)
        let beatSec = 0.68
        let totalBeats = 32
        let totalSec = beatSec * Double(totalBeats)
        let frameCount = AVAudioFrameCount(totalSec * sampleRate)

        let chords: [[Double]] = [
            [261.63, 329.63, 392.00, 493.88, 587.33],
            [220.00, 261.63, 329.63, 392.00, 493.88],
            [174.61, 220.00, 261.63, 329.63, 392.00],
            [196.00, 246.94, 293.66, 329.63, 440.00],
        ]
        let pattern = [0, 2, 4, 3, 1, 2, 4, 2]

        if let mBuf = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: frameCount) {
            mBuf.frameLength = frameCount
            let left = mBuf.floatChannelData![0]
            let right = mBuf.floatChannelData![1]
            memset(left, 0, Int(frameCount) * MemoryLayout<Float>.size)
            memset(right, 0, Int(frameCount) * MemoryLayout<Float>.size)

            for beat in 0..<totalBeats {
                let barIdx = (beat / 8) % chords.count
                let step = beat % 8
                let chord = chords[barIdx]
                let startSample = Int(Double(beat) * beatSec * sampleRate)

                // Warm pad swell at start of each 8-beat bar
                if step == 0 {
                    for i in 0..<3 {
                        addWrappedTone(
                            left: left, right: right, totalFrames: Int(frameCount),
                            startFrame: startSample, duration: 3.1,
                            freqStart: chord[i] * 0.5, freqEnd: chord[i] * 0.5,
                            amp: 0.085, attack: 0.55, pan: Float(i - 1) * 0.28, warmHarmonic: true
                        )
                    }
                }

                // Soft kalimba pluck
                let noteIdx = pattern[step] % chord.count
                let octave = (step % 3 == 2) ? 2.0 : 1.0
                let freq = chord[noteIdx] * octave
                addWrappedTone(
                    left: left, right: right, totalFrames: Int(frameCount),
                    startFrame: startSample, duration: 1.45,
                    freqStart: freq, freqEnd: freq,
                    amp: 0.14, attack: 0.02, pan: (step % 2 == 0 ? -0.18 : 0.18), warmHarmonic: false
                )

                // Delicate high bell shimmer on steps 2 & 6
                if step == 2 || step == 6 {
                    let shimmerStart = startSample + Int(0.12 * sampleRate)
                    addWrappedTone(
                        left: left, right: right, totalFrames: Int(frameCount),
                        startFrame: shimmerStart, duration: 1.15,
                        freqStart: chord[4] * 2.0, freqEnd: chord[4] * 2.0,
                        amp: 0.045, attack: 0.025, pan: (step == 2 ? 0.35 : -0.35), warmHarmonic: false
                    )
                }
            }

            // Soft peak limiter to ensure zero clipping
            for i in 0..<Int(frameCount) {
                left[i] = max(-0.92, min(0.92, left[i]))
                right[i] = max(-0.92, min(0.92, right[i]))
            }
            musicBuffer = mBuf
        }

        // 2. Pre-bake crisp SFX buffers
        var built: [String: AVAudioPCMBuffer] = [:]
        built["select"] = makeToneBuffer([(580, 720, 0.08, 0.24, 0)])
        built["swap"] = makeToneBuffer([(340, 480, 0.095, 0.22, 0)])
        built["invalid"] = makeToneBuffer([(230, 175, 0.11, 0.24, 0), (185, 140, 0.13, 0.20, 0.07)])
        built["striped"] = makeToneBuffer([(420, 1480, 0.28, 0.24, 0), (680, 1760, 0.28, 0.14, 0.02)])
        built["bomb"] = makeToneBuffer([(190, 52, 0.32, 0.38, 0), (520, 180, 0.22, 0.2, 0.02)])
        built["colorBomb"] = makeToneBuffer([
            (523.25, 523.25, 0.34, 0.20, 0.0),
            (659.25, 659.25, 0.34, 0.20, 0.055),
            (783.99, 783.99, 0.34, 0.20, 0.11),
            (1046.50, 1046.50, 0.38, 0.22, 0.165),
            (1318.51, 1318.51, 0.42, 0.24, 0.22),
        ])
        built["ice"] = makeToneBuffer([(1480, 2100, 0.09, 0.18, 0), (1960, 1280, 0.11, 0.12, 0.03)])
        built["hint"] = makeToneBuffer([(783.99, 783.99, 0.18, 0.22, 0), (1046.50, 1046.50, 0.26, 0.24, 0.09)])
        built["shuffle"] = makeToneBuffer([
            (420, 420, 0.12, 0.16, 0.0),
            (520, 520, 0.12, 0.16, 0.05),
            (620, 620, 0.12, 0.16, 0.10),
            (740, 740, 0.12, 0.16, 0.15),
        ])
        built["win"] = makeToneBuffer([
            (523.25, 523.25, 0.45, 0.22, 0.0),
            (659.25, 659.25, 0.50, 0.22, 0.09),
            (783.99, 783.99, 0.55, 0.22, 0.18),
            (1046.50, 1046.50, 0.62, 0.25, 0.27),
            (1318.51, 1318.51, 0.72, 0.26, 0.36),
        ])
        built["lose"] = makeToneBuffer([
            (392.00, 392.00, 0.35, 0.22, 0.0),
            (349.23, 349.23, 0.35, 0.22, 0.14),
            (329.63, 329.63, 0.35, 0.22, 0.28),
            (261.63, 261.63, 0.45, 0.24, 0.42),
        ])

        let comboScale = [523.25, 587.33, 659.25, 783.99, 880.00, 1046.50, 1174.66, 1318.51]
        for (i, base) in comboScale.enumerated() {
            built["match_\(i)"] = makeToneBuffer([
                (base, base, 0.24, 0.28, 0),
                (base * 1.25, base * 1.25, 0.26, 0.16, 0.04),
            ])
        }

        DispatchQueue.main.async { [weak self] in
            guard let self else { return }
            self.sfxBuffers = built
            self.isPrepared = true
            if self.musicGain > 0 {
                self.ensureRunningAndPlayMusic()
            }
        }
    }

    private func addWrappedTone(
        left: UnsafeMutablePointer<Float>,
        right: UnsafeMutablePointer<Float>,
        totalFrames: Int,
        startFrame: Int,
        duration: Double,
        freqStart: Double,
        freqEnd: Double,
        amp: Float,
        attack: Double,
        pan: Float,
        warmHarmonic: Bool
    ) {
        let len = Int(duration * sampleRate)
        let attackFrames = max(1, Int(attack * sampleRate))
        let lGain = amp * (0.5 - 0.5 * pan)
        let rGain = amp * (0.5 + 0.5 * pan)
        var phase = 0.0

        for i in 0..<len {
            let t = Double(i) / Double(len)
            let freq = freqStart + (freqEnd - freqStart) * t
            phase += (2.0 * .pi * freq) / sampleRate
            var sample = sin(phase)
            if warmHarmonic {
                sample = sample * 0.78 + sin(phase * 2.0) * 0.14
            }
            let env: Double
            if i < attackFrames {
                env = Double(i) / Double(attackFrames)
            } else {
                let decayProg = Double(i - attackFrames) / Double(max(1, len - attackFrames))
                env = pow(1.0 - decayProg, 2.2)
            }
            let val = Float(sample * env)
            let idx = (startFrame + i) % totalFrames
            left[idx] += val * lGain
            right[idx] += val * rGain
        }
    }

    private func makeToneBuffer(_ notes: [(Double, Double, Double, Float, Double)]) -> AVAudioPCMBuffer? {
        let maxEnd = notes.map { $0.4 + $0.2 }.max() ?? 0.3
        let totalFrames = AVAudioFrameCount((maxEnd + 0.03) * sampleRate)
        guard let buf = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: totalFrames) else { return nil }
        buf.frameLength = totalFrames
        let left = buf.floatChannelData![0]
        let right = buf.floatChannelData![1]
        memset(left, 0, Int(totalFrames) * MemoryLayout<Float>.size)
        memset(right, 0, Int(totalFrames) * MemoryLayout<Float>.size)

        for (f0, f1, dur, amp, delay) in notes {
            let start = Int(delay * sampleRate)
            let len = Int(dur * sampleRate)
            let att = max(1, Int(0.012 * sampleRate))
            var phase = 0.0
            for i in 0..<len where (start + i) < Int(totalFrames) {
                let t = Double(i) / Double(len)
                let freq = f0 + (f1 - f0) * t
                phase += (2.0 * .pi * freq) / sampleRate
                let env: Double
                if i < att {
                    env = Double(i) / Double(att)
                } else {
                    let dp = Double(i - att) / Double(max(1, len - att))
                    env = pow(1.0 - dp, 2.4)
                }
                let val = Float(sin(phase) * env) * amp
                left[start + i] += val
                right[start + i] += val
            }
        }
        return buf
    }

    private func playSfx(_ key: String) {
        guard sfxGain > 0, isPrepared, let buf = sfxBuffers[key], !sfxPlayers.isEmpty else { return }
        if !engine.isRunning {
            try? engine.start()
        }
        let player = sfxPlayers[nextSfxIndex % sfxPlayers.count]
        nextSfxIndex += 1
        if player.isPlaying {
            player.stop()
        }
        player.scheduleBuffer(buf, at: nil, options: [])
        player.play()
    }

    func sfxSelect() { playSfx("select") }
    func sfxSwap() { playSfx("swap") }
    func sfxInvalid() { playSfx("invalid") }
    func sfxMatch(combo: Int) {
        let idx = max(0, min(7, combo - 1))
        playSfx("match_\(idx)")
    }
    func sfxStriped() { playSfx("striped") }
    func sfxBomb() { playSfx("bomb") }
    func sfxColorBomb() { playSfx("colorBomb") }
    func sfxIce() { playSfx("ice") }
    func sfxHint() { playSfx("hint") }
    func sfxShuffle() { playSfx("shuffle") }
    func sfxWin() { playSfx("win") }
    func sfxLose() { playSfx("lose") }
}
