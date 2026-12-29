package br.com.minhagrana.app;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertThrows;
import static org.junit.Assert.assertTrue;

import com.getcapacitor.JSObject;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.file.Files;
import java.util.Base64;
import java.util.Random;
import org.junit.Before;
import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;

public class ArquivoTemporarioCsvTest {

    @Rule
    public final TemporaryFolder pasta = new TemporaryFolder();

    private File cache;

    @Before
    public void criarCache() throws IOException {
        cache = pasta.newFolder("cache");
    }

    @Test
    public void preparaArquivoGrandeSemDeixarBase64NosDadosDaChamada() throws Exception {
        byte[] conteudo = new byte[3 * 1024 * 1024];
        new Random(216).nextBytes(conteudo);
        JSObject dados = dadosCom(conteudo);

        ArquivoTemporarioCsv.preparar(dados, cache);

        assertFalse(dados.has("base64"));
        assertTrue(dados.toString().length() < 1024);
        assertEquals("relatorio.csv", dados.getString("nome"));
        File temporario = temporarioDe(dados);
        assertTrue(temporario.getCanonicalPath().startsWith(cache.getCanonicalPath()));
        assertArrayEquals(conteudo, Files.readAllBytes(temporario.toPath()));
    }

    @Test
    public void recusaBase64InvalidoSemDeixarTemporario() {
        JSObject dados = new JSObject().put("base64", "%%%");

        assertThrows(IllegalArgumentException.class, () -> ArquivoTemporarioCsv.preparar(dados, cache));

        assertEquals(0, arquivosNoCache());
    }

    @Test
    public void removeSobrasDeExportacoesAnteriores() throws Exception {
        JSObject anterior = dadosCom(new byte[] { 1 });
        ArquivoTemporarioCsv.preparar(anterior, cache);

        ArquivoTemporarioCsv.preparar(dadosCom(new byte[] { 2 }), cache);

        assertFalse(temporarioDe(anterior).exists());
        assertEquals(1, arquivosNoCache());
    }

    @Test
    public void gravaNoDestinoEApagaOTemporario() throws Exception {
        byte[] conteudo = "data;valor\n".getBytes("UTF-8");
        File temporario = prepararTemporario(conteudo);
        DestinoFalso destino = new DestinoFalso(new ByteArrayOutputStream());

        ArquivoTemporarioCsv.gravar(temporario.getPath(), destino);

        assertArrayEquals(conteudo, ((ByteArrayOutputStream) destino.saida).toByteArray());
        assertFalse(destino.excluido);
        assertFalse(temporario.exists());
    }

    @Test
    public void excluiODocumentoIncompletoEmQualquerExcecaoNaGravacao() throws Exception {
        File temporario = prepararTemporario(new byte[] { 1 });
        DestinoFalso destino = new DestinoFalso(
            new OutputStream() {
                @Override
                public void write(int b) {
                    throw new IllegalStateException("provedor falhou");
                }
            }
        );

        assertThrows(IllegalStateException.class, () -> ArquivoTemporarioCsv.gravar(temporario.getPath(), destino));

        assertTrue(destino.excluido);
        assertFalse(temporario.exists());
    }

    @Test
    public void excluiODocumentoQuandoODestinoNaoAbre() throws Exception {
        File temporario = prepararTemporario(new byte[] { 1 });
        DestinoFalso destino = new DestinoFalso(null);

        assertThrows(IOException.class, () -> ArquivoTemporarioCsv.gravar(temporario.getPath(), destino));

        assertTrue(destino.excluido);
        assertFalse(temporario.exists());
    }

    @Test
    public void excluiODocumentoQuandoOTemporarioSumiu() {
        DestinoFalso destino = new DestinoFalso(new ByteArrayOutputStream());

        assertThrows(IOException.class, () -> ArquivoTemporarioCsv.gravar(null, destino));

        assertTrue(destino.excluido);
    }

    @Test
    public void apagaTemporarioNoCancelamentoMesmoSemCaminho() throws Exception {
        File temporario = prepararTemporario(new byte[] { 1 });

        ArquivoTemporarioCsv.apagar(temporario.getPath());
        ArquivoTemporarioCsv.apagar(null);

        assertFalse(temporario.exists());
    }

    private static JSObject dadosCom(byte[] conteudo) {
        return new JSObject().put("nome", "relatorio.csv").put("base64", Base64.getEncoder().encodeToString(conteudo));
    }

    private static File temporarioDe(JSObject dados) {
        return new File(dados.getString(ArquivoTemporarioCsv.CHAVE));
    }

    private File prepararTemporario(byte[] conteudo) throws IOException {
        JSObject dados = dadosCom(conteudo);
        ArquivoTemporarioCsv.preparar(dados, cache);
        return temporarioDe(dados);
    }

    private int arquivosNoCache() {
        File[] arquivos = new File(cache, ArquivoTemporarioCsv.PASTA).listFiles();
        return arquivos == null ? 0 : arquivos.length;
    }

    private static class DestinoFalso implements ArquivoTemporarioCsv.Destino {

        final OutputStream saida;
        boolean excluido;

        DestinoFalso(OutputStream saida) {
            this.saida = saida;
        }

        @Override
        public OutputStream abrir() {
            return saida;
        }

        @Override
        public void excluir() {
            excluido = true;
        }
    }
}
