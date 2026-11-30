package pt.voleibol.gestao.identity;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.regex.Pattern;

import jakarta.servlet.http.HttpServletRequest;

import org.springframework.stereotype.Component;

/**
 * Endereço do cliente usado como chave do limitador de login.
 *
 * <p>Por omissão usa o endereço da ligação ({@code getRemoteAddr()}). Atrás de proxies de
 * confiança, ativar {@code app.security.login-rate-limit.trust-forwarded-headers} para escolher o
 * endereço contando {@code trusted-proxy-count} posições a partir da DIREITA da lista
 * {@code X-Forwarded-For}: cada proxy de confiança acrescenta a sua entrada à lista, pelo que o IP
 * do cliente fica na posição {@code len - trusted-proxy-count} (a esquerda das entradas dos proxies
 * confiáveis). O valor é só aceite se passar validação de formato de IP (sem resolução de DNS);
 * se a lista tiver menos de N entradas ou a entrada em causa for inválida, recorre ao endereço da
 * ligação. Assim o cliente não consegue escolher o próprio IP forjando a entrada esquerda do
 * cabeçalho — mas o número de proxies tem de coincidir com a cadeia real, sob pena de o IP
 * escolhido não ser o do cliente.
 */
@Component
class ClientIpResolver {

    private static final String FORWARDED_FOR = "X-Forwarded-For";

    /** Quadra de pontos com octetos 0–255. */
    private static final Pattern IPV4 = Pattern.compile(
            "^((25[0-5]|2[0-4][0-9]|1[0-9]{2}|[1-9]?[0-9])\\.){3}(25[0-5]|2[0-4][0-9]|1[0-9]{2}|[1-9]?[0-9])$");

    /**
     * Endereço IPv6: forma completa, compressão com {@code ::} e IPv4 incorporado (ex.
     * {@code ::ffff:1.2.3.4}). Construído por partes para manter a leitura; a validação é só de
     * formato — nenhuma destas comparações faz resolução de DNS.
     */
    private static final Pattern IPV6;

    static {
        String g = "[0-9A-Fa-f]{1,4}";
        String octet = "(25[0-5]|2[0-4][0-9]|1[0-9]{2}|[1-9]?[0-9])";
        String v4 = "(?:" + octet + "(?:\\." + octet + "){3})";
        List<String> alternates = new ArrayList<>();
        // Sem "::": 8 grupos, ou 6 grupos + 4 octetos (IPv4 incorporado).
        alternates.add("(?:(?:" + g + "):){7}" + g);
        alternates.add("(?:(?:" + g + "):){5}:" + v4);
        // Com "::": K grupos à esquerda, M à direita. Grupos puros: K+M <= 7; com IPv4 à direita
        // (que conta como 2 grupos): K+M <= 6.
        for (int k = 0; k <= 7; k++) {
            for (int m = 0; m + k <= 7; m++) {
                String left = k == 0 ? "" : g + "(?::" + g + "){" + (k - 1) + "}";
                String right = m == 0 ? "" : g + "(?::" + g + "){" + (m - 1) + "}";
                alternates.add("(?:" + left + "::" + right + ")");
                if (k + m <= 6) {
                    String rightV4 = m == 0 ? "" : g + "(?::" + g + "){" + (m - 1) + "}:";
                    alternates.add("(?:" + left + "::" + rightV4 + v4 + ")");
                }
            }
        }
        IPV6 = Pattern.compile("^(?:" + String.join("|", alternates) + ")$");
    }

    private final boolean trustForwardedHeaders;
    private final int trustedProxyCount;

    ClientIpResolver(LoginRateLimitProperties properties) {
        this.trustForwardedHeaders = properties.trustForwardedHeaders();
        this.trustedProxyCount = properties.trustedProxyCount();
    }

    String resolve(HttpServletRequest request) {
        if (trustForwardedHeaders) {
            String header = request.getHeader(FORWARDED_FOR);
            if (header != null) {
                List<String> entries = Arrays.stream(header.split(","))
                        .map(String::trim)
                        .filter(entry -> !entry.isEmpty())
                        .toList();
                int index = entries.size() - trustedProxyCount;
                if (index >= 0 && isValidIp(entries.get(index))) {
                    return entries.get(index);
                }
            }
        }
        String remote = request.getRemoteAddr();
        return remote == null || remote.isBlank() ? "unknown" : remote;
    }

    /** Validação só de formato (sem resolução de DNS): o candidato tem de ser um IP válido. */
    static boolean isValidIp(String value) {
        return value != null && (IPV4.matcher(value).matches() || IPV6.matcher(value).matches());
    }
}
