package pt.voleibol.gestao.identity;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.util.Arrays;
import java.util.Base64;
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
 * O byte de versão permite formatos futuros; a tolerância para valores legado é intencional —
 * segredos escritos antes da cifra ficam legíveis e voltam a ser cifrados na próxima inscrição.
 */
@Component
public final class MfaSecretCipher {

    private static final byte VERSAO = 0x01;
    private static final int TAMANHO_NONCE = 12;
    private static final int TAMANHO_ETIQUETA = 16;
    private static final int TAMANHO_BLOB_MINIMO = 1 + TAMANHO_NONCE + TAMANHO_ETIQUETA;
    private static final int TAMANHO_CHAVE = 32;

    private final SecretKeySpec chave;
    private final SecureRandom aleatorio = new SecureRandom();

    public MfaSecretCipher(byte[] chave) {
        if (chave.length != TAMANHO_CHAVE) {
            throw new IllegalArgumentException("A chave AES-256 tem de ter " + TAMANHO_CHAVE + " bytes");
        }
        this.chave = new SecretKeySpec(chave, "AES");
    }

    /** Cifra o segredo Base32 num blob Base64 pronto a guardar na coluna. */
    public String encrypt(String segredoBase32) {
        byte[] nonce = new byte[TAMANHO_NONCE];
        aleatorio.nextBytes(nonce);
        byte[] cifrado = cifrar(chave, nonce, segredoBase32.getBytes(StandardCharsets.UTF_8));
        byte[] blob = new byte[1 + TAMANHO_NONCE + cifrado.length];
        blob[0] = VERSAO;
        System.arraycopy(nonce, 0, blob, 1, TAMANHO_NONCE);
        System.arraycopy(cifrado, 0, blob, 1 + TAMANHO_NONCE, cifrado.length);
        return Base64.getEncoder().encodeToString(blob);
    }

    /**
     * Decifra o valor guardado; devolve o valor original se não for um blob v1 válido (segredo
     * legado em texto claro, ou um Base32 que não passa no GCM) — por isso o MFA legado continua
     * a funcionar sem backfill.
     */
    public String decrypt(String guardado) {
        if (guardado == null) {
            return null;
        }
        byte[] blob;
        try {
            blob = Base64.getDecoder().decode(guardado);
        } catch (IllegalArgumentException e) {
            return guardado;
        }
        if (blob.length < TAMANHO_BLOB_MINIMO || blob[0] != VERSAO) {
            return guardado;
        }
        try {
            byte[] nonce = Arrays.copyOfRange(blob, 1, 1 + TAMANHO_NONCE);
            byte[] texto = decifrar(chave, nonce, Arrays.copyOfRange(blob, 1 + TAMANHO_NONCE, blob.length));
            return new String(texto, StandardCharsets.UTF_8);
        } catch (GeneralSecurityException e) {
            return guardado;
        }
    }

    private static byte[] cifrar(SecretKeySpec chave, byte[] nonce, byte[] dados) {
        try {
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, chave, new GCMParameterSpec(TAMANHO_ETIQUETA * 8, nonce));
            return cipher.doFinal(dados);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("Não é possível cifrar com AES/GCM", e);
        }
    }

    private static byte[] decifrar(SecretKeySpec chave, byte[] nonce, byte[] dados)
            throws GeneralSecurityException {
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.DECRYPT_MODE, chave, new GCMParameterSpec(TAMANHO_ETIQUETA * 8, nonce));
        return cipher.doFinal(dados);
    }
}
