package pt.voleibol.gestao.identity;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.util.Arrays;
import java.util.Base64;
import java.util.UUID;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;

import org.springframework.stereotype.Component;

/**
 * Cifra o segredo TOTP em repouso ({@code app_user.mfa_secret}) com AES-256-GCM. A única fronteira
 * onde o segredo sai de texto claro é esta: {@code MfaRepository} cifra na escrita e decifra na
 * leitura, e o resto da aplicação continua a ver o segredo Base32 em claro.
 *
 * <p>Formato do blob: {@code Base64(0x01 ‖ nonce de 12 bytes ‖ texto cifrado + etiqueta GCM)}.
 * O id do utilizador entra como dados autenticados (AAD): um blob roubado não pode ser lido por
 * outro utilizador, porque a verificação GCM falha em vez de devolver o segredo.
 *
 * <p>A decifragem é estrita: não há suporte para valores em claro nem para versões desconhecidas.
 * Qualquer valor que não seja um blob v1 válido (não Base64, blob curto, versão errada, falha no
 * GCM) levanta {@link IllegalStateException} sem incluir o próprio valor na mensagem.
 */
@Component
public final class MfaSecretCipher {

    private static final byte VERSAO = 0x01;
    private static final int TAMANHO_NONCE = 12;
    private static final int TAMANHO_ETIQUETA = 16;
    private static final int TAMANHO_BLOB_MINIMO = 1 + TAMANHO_NONCE + TAMANHO_ETIQUETA;

    /** Chave AES-256 exige exatamente 32 bytes; a validação é idêntica no construtor e na {@code SecurityConfig}. */
    public static final int TAMANHO_CHAVE = 32;
    static final String CHAVE_INVALIDA = "A chave AES-256 tem de ter exatamente " + TAMANHO_CHAVE + " bytes";

    private final SecretKeySpec chave;
    private final SecureRandom aleatorio = new SecureRandom();

    public MfaSecretCipher(byte[] chave) {
        if (chave.length != TAMANHO_CHAVE) {
            throw new IllegalArgumentException(CHAVE_INVALIDA);
        }
        this.chave = new SecretKeySpec(chave, "AES");
    }

    /** Cifra o segredo Base32 num blob Base64 pronto a guardar na coluna, autenticando o utilizador por AAD. */
    public String encrypt(UUID userId, String segredoBase32) {
        byte[] nonce = new byte[TAMANHO_NONCE];
        aleatorio.nextBytes(nonce);
        byte[] cifrado = cifrar(chave, nonce, aad(userId), segredoBase32.getBytes(StandardCharsets.UTF_8));
        byte[] blob = new byte[1 + TAMANHO_NONCE + cifrado.length];
        blob[0] = VERSAO;
        System.arraycopy(nonce, 0, blob, 1, TAMANHO_NONCE);
        System.arraycopy(cifrado, 0, blob, 1 + TAMANHO_NONCE, cifrado.length);
        return Base64.getEncoder().encodeToString(blob);
    }

    /**
     * Decifra o blob guardado, autenticando a ligação ao utilizador (AAD). {@code null} mantém-se
     * {@code null} (MFA desligado); qualquer outro valor que não seja um blob v1 válido levanta
     * {@link IllegalStateException} — não há decifragem tolerante para texto em claro.
     */
    public String decrypt(UUID userId, String guardado) {
        if (guardado == null) {
            return null;
        }
        byte[] blob;
        try {
            blob = Base64.getDecoder().decode(guardado);
        } catch (IllegalArgumentException e) {
            throw new IllegalStateException("O segredo MFA guardado não é um blob AES-256-GCM válido: não é Base64");
        }
        if (blob.length < TAMANHO_BLOB_MINIMO) {
            throw new IllegalStateException("O segredo MFA guardado não é um blob AES-256-GCM válido: é curto demais");
        }
        if (blob[0] != VERSAO) {
            throw new IllegalStateException("O segredo MFA guardado não é um blob AES-256-GCM válido: versão desconhecida");
        }
        try {
            byte[] nonce = Arrays.copyOfRange(blob, 1, 1 + TAMANHO_NONCE);
            byte[] texto = decifrar(chave, nonce, aad(userId),
                    Arrays.copyOfRange(blob, 1 + TAMANHO_NONCE, blob.length));
            return new String(texto, StandardCharsets.UTF_8);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException(
                    "O segredo MFA guardado não é um blob AES-256-GCM válido: falha na verificação GCM", e);
        }
    }

    /** O AAD liga o blob ao utilizador: ler o blob com outro id falha na verificação GCM. */
    private static byte[] aad(UUID userId) {
        return userId.toString().getBytes(StandardCharsets.UTF_8);
    }

    private static byte[] cifrar(SecretKeySpec chave, byte[] nonce, byte[] aad, byte[] dados) {
        try {
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            GCMParameterSpec spec = new GCMParameterSpec(TAMANHO_ETIQUETA * 8, nonce);
            cipher.init(Cipher.ENCRYPT_MODE, chave, spec);
            cipher.updateAAD(aad);
            return cipher.doFinal(dados);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("Não é possível cifrar com AES/GCM", e);
        }
    }

    private static byte[] decifrar(SecretKeySpec chave, byte[] nonce, byte[] aad, byte[] dados)
            throws GeneralSecurityException {
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        GCMParameterSpec spec = new GCMParameterSpec(TAMANHO_ETIQUETA * 8, nonce);
        cipher.init(Cipher.DECRYPT_MODE, chave, spec);
        cipher.updateAAD(aad);
        return cipher.doFinal(dados);
    }
}
