package pt.voleibol.gestao.identity;

import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.UUID;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class MfaSecretCipherTest {

    private static final byte[] CHAVE_TESTE = "test-mfa-key-32-bytes-do-not-use".getBytes(StandardCharsets.UTF_8);
    private static final MfaSecretCipher CIFRA = new MfaSecretCipher(CHAVE_TESTE);
    private static final String SEGREDO_BASE32 = "JBSWY3DPEHPK3PXP"; // 16 chars = 80 bits (exemplo RFC 6238)
    private static final UUID UTILIZADOR = UUID.randomUUID();

    @Test
    void idaEVoltaCifraERetornaOriginal() {
        String cifrado = CIFRA.encrypt(UTILIZADOR, SEGREDO_BASE32);
        assertThat(CIFRA.decrypt(UTILIZADOR, cifrado)).isEqualTo(SEGREDO_BASE32);
    }

    @Test
    void cadaCifracaoUsaNonceDiferente() {
        assertThat(CIFRA.encrypt(UTILIZADOR, SEGREDO_BASE32))
                .isNotEqualTo(CIFRA.encrypt(UTILIZADOR, SEGREDO_BASE32));
    }

    @Test
    void blobDeOutroUtilizadorFalhaNoAad() {
        String cifrado = CIFRA.encrypt(UTILIZADOR, SEGREDO_BASE32);

        assertThatThrownBy(() -> CIFRA.decrypt(UUID.randomUUID(), cifrado))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("falha na verificação GCM");
    }

    @Test
    void chaveErradaFalhaNaVerificacaoGcm() {
        byte[] chaveErrada = "chave-errada-32-bytes-diferente!".getBytes(StandardCharsets.UTF_8);
        MfaSecretCipher cifraErrada = new MfaSecretCipher(chaveErrada);
        String cifrado = CIFRA.encrypt(UTILIZADOR, SEGREDO_BASE32);

        assertThatThrownBy(() -> cifraErrada.decrypt(UTILIZADOR, cifrado))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("falha na verificação GCM");
    }

    @Test
    void blobAdulteradoFalhaNaVerificacaoGcm() {
        byte[] blob = Base64.getDecoder().decode(CIFRA.encrypt(UTILIZADOR, SEGREDO_BASE32));
        // Muda um byte do ciphertext (não do nonce nem da tag) -> autenticação GCM falha
        blob[blob.length - 5] ^= 0xFF;

        assertThatThrownBy(() -> CIFRA.decrypt(UTILIZADOR, Base64.getEncoder().encodeToString(blob)))
                .isInstanceOf(IllegalStateException.class);
    }

    @Test
    void segredoEmTextoClaroNaoEAcetado() {
        // Base32 em claro (o que se guardava antes): não é um blob v1, não passa em claro.
        // "JBSWY3DPEHPK3PXP" é Base64 válido mas só tem 12 bytes decodificados -> curto demais.
        assertThatThrownBy(() -> CIFRA.decrypt(UTILIZADOR, SEGREDO_BASE32))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("curto demais");
    }

    @Test
    void valorQueNaoEBase64FalaSemLevarOValorAMensagem() {
        String valor = "valor-impossivel-de-ler-!";

        assertThatThrownBy(() -> CIFRA.decrypt(UTILIZADOR, valor))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("não é Base64")
                .hasMessageNotContaining(valor);
    }

    @Test
    void blobComVersaoDesconhecidaFala() {
        byte[] blob = new byte[1 + 12 + 16];
        blob[0] = 0x02;

        assertThatThrownBy(() -> CIFRA.decrypt(UTILIZADOR, Base64.getEncoder().encodeToString(blob)))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("versão desconhecida");
    }

    @Test
    void blobCurtoDemaisFala() {
        String curto = Base64.getEncoder().encodeToString(new byte[] { 0x01, 0, 0, 0 });

        assertThatThrownBy(() -> CIFRA.decrypt(UTILIZADOR, curto))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("curto demais");
    }

    @Test
    void nullRetornaNull() {
        // A coluna é NULL enquanto o MFA está desligado; isso não é erro.
        assertThat(CIFRA.decrypt(UTILIZADOR, null)).isNull();
    }

    @Test
    void construtorRejeitaChaveComTamanhoErrado() {
        assertThatThrownBy(() -> new MfaSecretCipher("curto".getBytes(StandardCharsets.UTF_8)))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("exatamente 32 bytes");
        assertThatThrownBy(() -> new MfaSecretCipher(
                new byte[64]))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("exatamente 32 bytes");
    }
}
