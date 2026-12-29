package br.com.minhagrana.app;

import com.getcapacitor.JSObject;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.file.Files;
import java.util.Base64;

/**
 * Mantém o conteúdo do CSV no cache enquanto o seletor de destino está aberto. O Capacitor salva os
 * dados da chamada no Bundle de estado, onde um base64 grande causa TransactionTooLargeException.
 */
final class ArquivoTemporarioCsv {

    static final String CHAVE = "temporario";
    static final String PASTA = "exportacao-csv";

    /** Documento escolhido no seletor. */
    interface Destino {
        OutputStream abrir() throws Exception;

        void excluir() throws Exception;
    }

    private ArquivoTemporarioCsv() {}

    /** Troca o base64 dos dados da chamada pelo caminho de um temporário com o conteúdo. */
    static void preparar(JSObject dados, File pastaCache) throws IOException {
        byte[] conteudo = Base64.getDecoder().decode(dados.getString("base64"));
        File pasta = new File(pastaCache, PASTA);
        apagarSobras(pasta);
        if (!pasta.isDirectory() && !pasta.mkdirs()) throw new IOException("Cache indisponível.");

        File temporario = File.createTempFile("csv", ".tmp", pasta);
        try (OutputStream saida = new FileOutputStream(temporario)) {
            saida.write(conteudo);
        } catch (IOException e) {
            apagar(temporario.getPath());
            throw e;
        }
        dados.remove("base64");
        dados.put(CHAVE, temporario.getPath());
    }

    /** Copia o temporário para o destino. O temporário é apagado em qualquer desfecho. */
    static void gravar(String caminho, Destino destino) throws Exception {
        try (OutputStream saida = destino.abrir()) {
            if (saida == null || caminho == null) throw new IOException("Arquivo indisponível para escrita.");
            Files.copy(new File(caminho).toPath(), saida);
        } catch (Exception e) {
            // O seletor já criou o documento. Tente remover o arquivo incompleto.
            try {
                destino.excluir();
            } catch (Exception ignorada) {
                // Alguns provedores não concedem permissão de remoção.
            }
            throw e;
        } finally {
            apagar(caminho);
        }
    }

    static void apagar(String caminho) {
        if (caminho != null) new File(caminho).delete();
    }

    /** Só há um seletor aberto por vez: o que restar de exportações anteriores está órfão. */
    private static void apagarSobras(File pasta) {
        File[] sobras = pasta.listFiles();
        if (sobras == null) return;
        for (File sobra : sobras) apagar(sobra.getPath());
    }
}
