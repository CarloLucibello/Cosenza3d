import SwiftUI
import Capacitor
import WebKit

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        GameViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}

private final class GameViewController: CAPBridgeViewController {
    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        #if DEBUG
        if ProcessInfo.processInfo.arguments.contains("--collaudo"), !testing {
            testing = true
            Task { await checkGame() }
        }
        #endif
    }

    #if DEBUG
    private var testing = false

    private func checkGame() async {
        let report = URL.documentsDirectory.appendingPathComponent("collaudo.txt")
        var state = "Pagina in caricamento"
        for _ in 0..<90 {
            do {
                if let result = try await webView?.evaluateJavaScript("""
                    (() => {
                      if (document.body?.dataset.ready !== 'true' || document.querySelector('#rotate').open) {
                        return document.querySelector('#loading-phase')?.textContent ?? document.readyState;
                      }
                      if (innerWidth <= innerHeight) return 'Gioco in verticale';
                      if (document.querySelector('#view').width < 2) return 'Canvas vuoto';
                      document.querySelector('#mini').click();
                      const map = document.querySelector('#panel').open && document.querySelector('#atlas').width > 0;
                      document.querySelector('#close').click();
                      return map ? 'OK' : 'Mappa non disponibile';
                    })()
                    """) as? String {
                    state = result
                    if state == "OK" { break }
                }
            } catch {
                state = error.localizedDescription
            }
            try? await Task.sleep(nanoseconds: 1_000_000_000)
        }
        try? state.write(to: report, atomically: true, encoding: .utf8)
    }
    #endif
}
