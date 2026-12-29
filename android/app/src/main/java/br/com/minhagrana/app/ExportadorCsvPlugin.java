package br.com.minhagrana.app;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.provider.DocumentsContract;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.OutputStream;

@CapacitorPlugin(name = "ExportadorCsv")
public class ExportadorCsvPlugin extends Plugin {

    @PluginMethod
    public void exportar(PluginCall call) {
        String nome = call.getString("nome");
        if (nome == null || !nome.matches("[\\p{L}\\p{N} _.-]+\\.csv") || call.getString("base64") == null) {
            call.reject("Arquivo CSV inválido.");
            return;
        }

        try {
            ArquivoTemporarioCsv.preparar(call.getData(), getContext().getCacheDir());
        } catch (Exception e) {
            call.reject("Não foi possível preparar o arquivo CSV.", e);
            return;
        }

        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("text/csv");
        intent.putExtra(Intent.EXTRA_TITLE, nome);
        try {
            startActivityForResult(call, intent, "aoEscolherDestino");
        } catch (Exception e) {
            apagarTemporario(call);
            call.reject("O seletor de arquivos não está disponível.", e);
        }
    }

    @ActivityCallback
    private void aoEscolherDestino(PluginCall call, ActivityResult resultado) {
        if (call == null) return;
        if (resultado.getResultCode() == Activity.RESULT_CANCELED) {
            apagarTemporario(call);
            call.resolve(new JSObject().put("resultado", "cancelado"));
            return;
        }

        Uri destino = resultado.getData() == null ? null : resultado.getData().getData();
        if (resultado.getResultCode() != Activity.RESULT_OK || destino == null) {
            apagarTemporario(call);
            call.reject("Nenhum destino foi recebido.");
            return;
        }

        execute(() -> gravarArquivo(call, destino));
    }

    private void gravarArquivo(PluginCall call, Uri destino) {
        var arquivos = getContext().getContentResolver();
        try {
            ArquivoTemporarioCsv.gravar(
                call.getString(ArquivoTemporarioCsv.CHAVE),
                new ArquivoTemporarioCsv.Destino() {
                    @Override
                    public OutputStream abrir() throws Exception {
                        return arquivos.openOutputStream(destino, "w");
                    }

                    @Override
                    public void excluir() throws Exception {
                        DocumentsContract.deleteDocument(arquivos, destino);
                    }
                }
            );
        } catch (Exception e) {
            call.reject("Não foi possível salvar o arquivo CSV.", e);
            return;
        }
        call.resolve(new JSObject().put("resultado", "salvo"));
    }

    private void apagarTemporario(PluginCall call) {
        ArquivoTemporarioCsv.apagar(call.getString(ArquivoTemporarioCsv.CHAVE));
    }
}
