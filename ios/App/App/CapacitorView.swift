import SwiftUI
import Capacitor
import UIKit

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        MinhaGranaBridgeViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}

private class MinhaGranaBridgeViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(ExportadorCsvPlugin())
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
