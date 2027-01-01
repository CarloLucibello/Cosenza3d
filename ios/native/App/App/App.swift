import SwiftUI
import Capacitor

@main
struct CapacitorApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) var appDelegate

    var body: some Scene {
        WindowGroup {
            CapacitorView()
                .ignoresSafeArea()
                .statusBarHidden()
                .onOpenURL { url in
                    if url.absoluteString == "cosenza3d://gioco" {
                        SceneDelegateProxy.shared.handle(openURL: url)
                    }
                }
        }
    }
}
