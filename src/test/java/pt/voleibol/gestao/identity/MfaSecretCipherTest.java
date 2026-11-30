package pt.voleibol.gestao.identity;

import java.nio.charset.StandardCharsets;
import java.util.Base64;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class MfaSecretCipherTest {

    private static final byte[] CHAVE_TESTE = "test-mfa-key-32-bytes-do-not-use".getBytes(StandardCharsets.UTF_8);
    private static final MfaSecretCipher CIFRA = new MfaSecretCipher(CHAVE_TESTE);
    private static final String SEGREDO_BASE32 = "JBSWY3DPEHPK3PXP"; // 16 chars = 80 bits (exemplo RFC 6238)

    @Test
    void idaEVoltaCifraERetornaOriginal() {
        String cifrado = CIFRA.encrypt(SEGREDO_BASE32);
        assertThat(CIFRA.decrypt(cifrado)).isEqualTo(SEGREDO_BASE32);
    }

    @Test
    void segredoLegadoEmTextoClaroPassaSemMudanca() {
        // Simula um segredo já guardado antes da cifra (Base32 em claro, não Base64 do blob)
        assertThat(CIFRA.decrypt(SEGREDO_BASE32)).isEqualTo(SEGREDO_BASE32);
    }

    @Test
    void blobComVersaoErradaRetornaOriginal() {
        // Cria um blob manual com versão 0x02 (desconhecida)
        byte[] nonce = new byte[12];
        byte[] dados = SEGREDO_BASE32.getBytes(StandardCharsets.UTF_8);
        byte[] blob = new byte[1 + nonce.length + dados.length];
        blob[0] = 0x02; // versão errada
        System.arraycopy(nonce, 0, blob, 1, nonce.length);
        System.arraycopy(dados, 0, blob, 1 + nonce.length, dados.length);
        String base64 = Base64.getEncoder().encodeToString(blob);
        assertThat(CIFRA.decrypt(base64)).isEqualTo(base64);
    }

    @Test
    void blobCurtoDemaisRetornaOriginal() {
        // Menos que 1 + 12 + 16 bytes
        String curto = Base64.getEncoder().encodeToString(new byte[] { 0x01, 0, 0, 0 });
        assertThat(CIFRA.decrypt(curto)).isEqualTo(curto);
    }

    @Test
    void blobAdulteradoFalhaNoGcmERetornaOriginal() {
        String cifrado = CIFRA.encrypt(SEGREDO_BASE32);
        byte[] blob = Base64.getDecoder().decode(cifrado);
        // Muda um byte do ciphertext (não do nonce nem da tag) -> autenticação GCM falha
        blob[blob.length - 5] ^= 0xFF;
        String adulterado = Base64.getEncoder().encodeToString(blob);
        assertThat(CIFRA.decrypt(adulterado)).isEqualTo(adulterado);
    }

    @Test
    void chaveErradaFalhaNoGcmERetornaOriginal() {
        byte[] chaveErrada = "chave-errada-32-bytes-diferente!".getBytes(StandardCharsets.UTF_8);
        MfaSecretCipher cifraErrada = new MfaSecretCipher(chaveErrada);
        String cifrado = CIFRA.encrypt(SEGREDO_BASE32);
        assertThat(cifraErrada.decrypt(cifrado)).isEqualTo(cifrado);
    }

    @Test
    void naoBase64RetornaOriginal() {
        assertThat(CIFRA.decrypt("isto-não-é-base64!!!")).isEqualTo("isto-não-é-base64!!!");
    }

    @Test
    void nullRetornaNull() {
        assertThat(CIFRA.decrypt(null)).isNull();
    }

    @Test
    void construtorRejeitaChaveComTamanhoErrado() {
        assertThatThrownBy(() -> new MfaSecretCipher("curto".getBytes(StandardCharsets.UTF_8)))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("32");
    }
}