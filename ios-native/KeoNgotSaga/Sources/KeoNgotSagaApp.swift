import SwiftUI
import UIKit

@main
struct KeoNgotSagaApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) var appDelegate
    @StateObject private var store = GameStore()
    @State private var screen: GameScreen = .home
    @State private var activeLevelId: Int = 1

    var body: some Scene {
        WindowGroup {
            ZStack {
                Color(hex: 0x230E26).ignoresSafeArea()

                switch screen {
                case .home:
                    HomeView(
                        store: store,
                        onPlay: { id in
                            activeLevelId = id
                            store.setLastLevel(id)
                            screen = .playing
                        },
                        onOpenMap: {
                            screen = .map
                        }
                    )
                case .map:
                    LevelMapView(
                        store: store,
                        onSelectLevel: { id in
                            activeLevelId = id
                            store.setLastLevel(id)
                            screen = .playing
                        },
                        onBack: {
                            screen = .home
                        }
                    )
                case .playing:
                    GameView(
                        levelId: activeLevelId,
                        store: store,
                        onSelectLevel: { id in
                            activeLevelId = id
                            store.setLastLevel(id)
                        },
                        onOpenMap: {
                            screen = .map
                        }
                    )
                }
            }
            .preferredColorScheme(.dark)
            .statusBarHidden(false)
            .onAppear {
                activeLevelId = store.lastLevelId
                NativeAudioEngine.shared.configure(
                    musicPercent: store.effectiveMusicPercent,
                    sfxPercent: store.effectiveSfxPercent
                )
            }
        }
    }
}

final class AppDelegate: NSObject, UIApplicationDelegate {
    func application(
        _ application: UIApplication,
        supportedInterfaceOrientationsFor window: UIWindow?
    ) -> UIInterfaceOrientationMask {
        [.portrait, .landscapeLeft, .landscapeRight]
    }
}
