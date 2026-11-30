package pt.voleibol.gestao.identity;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Base64;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class SecurityConfigTest {

    private final SecurityConfig config = new SecurityConfig();

    @Test
    void segredoValidoGeraChaveHmac() {
        byte[] bytes = "clave-de-teste-com-mais-de-32-bytes-ok!".getBytes(StandardCharsets.UTF_8);
        JwtProperties properties = properties(Base64.getEncoder().encodeToString(bytes));

        assertThat(config.jwtSecretKey(properties).getAlgorithm()).isEqualTo("HmacSHA256");
        assertThat(config.jwtSecretKey(properties).getEncoded()).isEqualTo(bytes);
    }

    @Test
    void segredoQueNaoEstaEmBase64Falha() {
        assertThatThrownBy(() -> config.jwtSecretKey(properties("não-é-base64!!")))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("Base64");
    }

    @Test
    void segredoComMenosDe32BytesFalha() {
        String curto = Base64.getEncoder().encodeToString("curto".getBytes(StandardCharsets.UTF_8));

        assertThatThrownBy(() -> config.jwtSecretKey(properties(curto)))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("32 bytes");
    }

    @Test
    void chaveMfaValidaGeraCifra() {
        byte[] bytes = "chave-mfa-teste-32-bytes-minimo!".getBytes(StandardCharsets.UTF_8);
        MfaProperties properties = mfaProperties(Base64.getEncoder().encodeToString(bytes));

        assertThat(config.mfaSecretCipher(properties)).isNotNull();
    }

    @Test
    void chaveMfaQueNaoEstaEmBase64Falha() {
        assertThatThrownBy(() -> config.mfaSecretCipher(mfaProperties("não-é-base64!!")))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("Base64");
    }

    @Test
    void chaveMfaComMenosDe32BytesFalha() {
        String curto = Base64.getEncoder().encodeToString("curto".getBytes(StandardCharsets.UTF_8));

        assertThatThrownBy(() -> config.mfaSecretCipher(mfaProperties(curto)))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("exatamente 32 bytes");
    }

    @Test
    void chaveMfaComMaisDe32BytesFalha() {
        String longa = Base64.getEncoder().encodeToString(
                "chave-mfa-teste-32-bytes-minimo!-ainda-mais-12-bytes".getBytes(StandardCharsets.UTF_8));

        assertThatThrownBy(() -> config.mfaSecretCipher(mfaProperties(longa)))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("exatamente 32 bytes");
    }

    @Test
    void chaveMfaVaziaFalhaComoArranqueSemChave() {
        // Fora de dev a chave não existe por defeito: APP_SECURITY_MFA_SECRET_KEY vazia chega como
        // string vazia e o arranque falha em vez de arranjar uma chave por conta.
        assertThatThrownBy(() -> config.mfaSecretCipher(mfaProperties("")))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("exatamente 32 bytes");
    }

    private static JwtProperties properties(String secret) {
        return new JwtProperties(secret, "gestao-clubes-voleibol",
                Duration.ofMinutes(15), Duration.ofDays(30));
    }

    private static MfaProperties mfaProperties(String secretKey) {
        return new MfaProperties(true, true, Duration.ofMinutes(5), 1, 10, secretKey);
    }
}
