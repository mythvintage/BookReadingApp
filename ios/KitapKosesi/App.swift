import UIKit
import WebKit

/// Kitap Köşesi'nin iOS kabuğu: yayındaki web uygulamasını tam ekran açar.
/// Site güncellendikçe uygulama da kendiliğinden güncellenir; kayıtlar telefonda (WebView deposunda) tutulur.
@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    var window: UIWindow?

    func application(_ application: UIApplication,
                     didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        let window = UIWindow(frame: UIScreen.main.bounds)
        window.rootViewController = WebViewController()
        window.makeKeyAndVisible()
        self.window = window
        return true
    }
}

final class WebViewController: UIViewController, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler {
    private let appURL = URL(string: "https://mythvintage.github.io/BookReadingApp/")!
    private let appHost = "mythvintage.github.io"
    private let appPath = "/BookReadingApp"
    private var webView: WKWebView!

    override var preferredStatusBarStyle: UIStatusBarStyle { .lightContent }

    override func loadView() {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()          // localStorage kalıcı: kayıtlar
        config.allowsInlineMediaPlayback = true
        // web uygulaması yedek dosyasını bu köprüyle verir
        config.userContentController.add(WeakHandler(self), name: "saveFile")
        config.userContentController.addUserScript(WKUserScript(
            source: "window.IOSBridge = { saveFile: function (n, c) { window.webkit.messageHandlers.saveFile.postMessage({ name: n, content: c }); return true; } };",
            injectionTime: .atDocumentStart, forMainFrameOnly: true))

        webView = WKWebView(frame: .zero, configuration: config)
        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.allowsBackForwardNavigationGestures = true
        webView.isOpaque = false
        let bg = UIColor(red: 0x12 / 255.0, green: 0x30 / 255.0, blue: 0x2a / 255.0, alpha: 1)
        webView.backgroundColor = bg
        webView.scrollView.backgroundColor = bg
        // sayfa güvenli alanları kendisi (env(safe-area-inset-*)) hesaplar
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        view = webView
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        webView.load(URLRequest(url: appURL))
    }

    private func isAppURL(_ url: URL) -> Bool {
        url.scheme == "https" && url.host == appHost && url.path.hasPrefix(appPath)
    }

    // MARK: - Gezinme

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = navigationAction.request.url else { return decisionHandler(.allow) }
        let isMain = navigationAction.targetFrame?.isMainFrame ?? false
        if !isMain && navigationAction.targetFrame != nil { return decisionHandler(.allow) }
        if isAppURL(url) || url.isFileURL || url.scheme == "about" || url.scheme == "blob" || url.scheme == "data" {
            return decisionHandler(.allow)
        }
        // uygulama dışındaki bağlantılar Safari'de açılsın
        UIApplication.shared.open(url)
        decisionHandler(.cancel)
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        showOffline(error)
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        showOffline(error)
    }

    private func showOffline(_ error: Error) {
        if (error as NSError).code == NSURLErrorCancelled { return }
        guard let file = Bundle.main.url(forResource: "offline", withExtension: "html") else { return }
        webView.loadFileURL(file, allowingReadAccessTo: file.deletingLastPathComponent())
    }

    // target="_blank" bağlantılar
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                 for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = navigationAction.request.url {
            if isAppURL(url) { webView.load(navigationAction.request) } else { UIApplication.shared.open(url) }
        }
        return nil
    }

    // MARK: - alert / confirm / prompt

    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
        let a = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "Tamam", style: .default) { _ in completionHandler() })
        present(a, animated: true)
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        let a = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "Vazgeç", style: .cancel) { _ in completionHandler(false) })
        a.addAction(UIAlertAction(title: "Tamam", style: .default) { _ in completionHandler(true) })
        present(a, animated: true)
    }

    func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String, defaultText: String?,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (String?) -> Void) {
        let a = UIAlertController(title: nil, message: prompt, preferredStyle: .alert)
        a.addTextField { $0.text = defaultText }
        a.addAction(UIAlertAction(title: "Vazgeç", style: .cancel) { _ in completionHandler(nil) })
        a.addAction(UIAlertAction(title: "Tamam", style: .default) { _ in completionHandler(a.textFields?.first?.text) })
        present(a, animated: true)
    }

    // MARK: - Yedek dosyası

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.name == "saveFile", let body = message.body as? [String: Any],
              let content = body["content"] as? String else { return }
        let raw = (body["name"] as? String) ?? "kitap-kosesi-yedek.json"
        let safe = String(raw.map { $0.isLetter || $0.isNumber || "._-".contains($0) ? $0 : "_" })
        let file = FileManager.default.temporaryDirectory.appendingPathComponent(safe.isEmpty ? "kitap-kosesi-yedek.json" : safe)
        do {
            try content.data(using: .utf8)?.write(to: file, options: .atomic)
        } catch { return }
        // Paylaş menüsü: "Dosyalar'a Kaydet", AirDrop, e-posta…
        let share = UIActivityViewController(activityItems: [file], applicationActivities: nil)
        if let pop = share.popoverPresentationController {
            pop.sourceView = view
            pop.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1)
            pop.permittedArrowDirections = []
        }
        present(share, animated: true)
    }
}

/// WKUserContentController betik işleyicisini güçlü tutar; döngüyü kırmak için zayıf sarmalayıcı.
private final class WeakHandler: NSObject, WKScriptMessageHandler {
    weak var target: WKScriptMessageHandler?
    init(_ target: WKScriptMessageHandler) { self.target = target }
    func userContentController(_ c: WKUserContentController, didReceive message: WKScriptMessage) {
        target?.userContentController(c, didReceive: message)
    }
}
