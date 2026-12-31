import SwiftUI
import Capacitor
import UIKit
import WebKit

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        MinhaGranaBridgeViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}

private class MinhaGranaBridgeViewController: CAPBridgeViewController {
    private var gestoVoltar: GestoVoltar?

    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(ExportadorCsvPlugin())
        if let webView {
            gestoVoltar = GestoVoltar(webView)
        }
    }
}

/// MG-237: arrastar da borda esquerda volta no histórico do Angular.
/// Não usa allowsBackForwardNavigationGestures: no simulador (iOS 27.3) o gesto do WKWebView não
/// disparou sobre o histórico do Angular. O WKWebView também não permite apagar o histórico; por
/// isso, ao passar pelo login, as telas anteriores são marcadas e o gesto não volta a elas.
private final class GestoVoltar: NSObject {
    private weak var webView: WKWebView?
    private var anterioresAoLogin: [WKBackForwardListItem] = []
    private var observacao: NSKeyValueObservation?

    init(_ webView: WKWebView) {
        self.webView = webView
        super.init()
        observacao = webView.observe(\.url) { [weak self] webView, _ in
            // A URL muda antes de a lista do histórico acompanhar; só lê no ciclo seguinte e
            // quando o item atual já é o login.
            DispatchQueue.main.async { [weak self, weak webView] in
                guard let historico = webView?.backForwardList,
                      historico.currentItem?.url.path == "/login" else {
                    return
                }
                self?.anterioresAoLogin = historico.backList
            }
        }
        let gesto = UIScreenEdgePanGestureRecognizer(target: self, action: #selector(voltar(_:)))
        gesto.edges = .left
        webView.addGestureRecognizer(gesto)
    }

    @objc private func voltar(_ gesto: UIScreenEdgePanGestureRecognizer) {
        // Exige arrasto para a direita; quem arrasta e desiste (volta o dedo) não navega.
        guard gesto.state == .ended,
              gesto.translation(in: gesto.view).x > 60,
              gesto.velocity(in: gesto.view).x >= 0,
              let webView,
              webView.url?.path != "/login",
              let anterior = webView.backForwardList.backItem,
              !anterioresAoLogin.contains(where: { $0 === anterior }) else {
            return
        }
        webView.goBack()
    }
}

@objc(ExportadorCsvPlugin)
private class ExportadorCsvPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "ExportadorCsvPlugin"
    let jsName = "ExportadorCsv"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "exportar", returnType: CAPPluginReturnPromise)
    ]

    @objc func exportar(_ call: CAPPluginCall) {
        guard let nome = call.getString("nome"),
              nome.range(of: #"\A[\p{L}\p{N} _.-]+\.csv\z"#, options: .regularExpression) != nil,
              let base64 = call.getString("base64"), let dados = Data(base64Encoded: base64) else {
            call.reject("Arquivo CSV inválido.")
            return
        }

        let arquivos = FileManager.default
        let pasta = arquivos.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        let arquivo = pasta.appendingPathComponent(nome)
        do {
            try arquivos.createDirectory(at: pasta, withIntermediateDirectories: false)
            try dados.write(to: arquivo, options: .atomic)
        } catch {
            try? arquivos.removeItem(at: pasta)
            call.reject("Não foi possível preparar o arquivo CSV.")
            return
        }

        DispatchQueue.main.async {
            guard let controller = self.bridge?.viewController,
                  controller.viewIfLoaded?.window != nil,
                  controller.presentedViewController == nil else {
                try? arquivos.removeItem(at: pasta)
                call.reject("O compartilhamento está indisponível.")
                return
            }
            let folha = UIActivityViewController(activityItems: [arquivo], applicationActivities: nil)
            folha.popoverPresentationController?.sourceView = controller.view
            let limites = controller.view.bounds
            folha.popoverPresentationController?.sourceRect = CGRect(x: limites.midX, y: limites.midY, width: 0, height: 0)
            folha.popoverPresentationController?.permittedArrowDirections = []
            folha.completionWithItemsHandler = { _, concluido, _, erro in
                try? arquivos.removeItem(at: pasta)
                if erro != nil {
                    call.reject("Não foi possível compartilhar o arquivo CSV.")
                } else {
                    call.resolve(["resultado": concluido ? "compartilhado" : "cancelado"])
                }
            }
            controller.present(folha, animated: true)
        }
    }
}
