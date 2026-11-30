package pt.voleibol.gestao.identity;

import java.net.Inet4Address;
import java.net.InetAddress;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;

import jakarta.servlet.http.HttpServletRequest;

import org.springframework.stereotype.Component;

/**
 * Endereço do cliente usado como chave do limitador de login.
 *
 * <p>Por omissão usa o endereço da ligação ({@code getRemoteAddr()}). Atrás de proxies de
 * confiança, ativar {@code app.security.login-rate-limit.trust-forwarded-headers} para escolher o
 * endereço contando {@code trusted-proxy-count} posições a partir da DIREITA da lista
 * {@code X-Forwarded-For}: cada proxy acrescenta à frente da lista o endereço do par que se ligou
 * a ELE (a ligação que lhe chegou), não o seu próprio endereço; assim, com N proxies de confiança,
 * o IP que chegou ao proxy mais interno está na posição {@code len - N}. O valor é só aceite se
 * for um literal IPv4/IPv6 (incluindo IPv4-mapeado, {@code ::ffff:a.b.c.d}), sem resolução de
 * DNS; se a lista tiver menos de N entradas ou a entrada em causa for inválida, recorre ao
 * endereço da ligação. Assim o cliente não consegue
 * escolher o próprio IP forjando as entradas à esquerda do cabeçalho — mas o número de proxies
 * tem de coincidir com a cadeia real, sob pena de o IP escolhido não ser o do cliente.
 */
@Component
class ClientIpResolver {

    private static final String FORWARDED_FOR = "X-Forwarded-For";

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

    /**
     * Validação só de formato: {@code value} tem de ser um literal IPv4, um literal IPv6, ou um
     * IPv4-mapeado em notação IPv6 ({@code ::ffff:a.b.c.d}). Usa {@link InetAddress#ofLiteral},
     * que só aceita literais — nomes de host levantam {@code IllegalArgumentException} (não há
     * resolução de DNS). Dois detalhes do parser do JDK: aceita octetos fora de 0–255 no IPv4
     * (trunca-os) e rejeita a forma mista {@code ::ffff:a.b.c.d}; por isso a forma canónica
     * devolvida tem de ser idêntica à entrada, e a cauda do IPv4-mapeado valida-se à parte.
     */
    static boolean isValidIp(String value) {
        if (value == null || value.isEmpty()) {
            return false;
        }
        String menor = value.toLowerCase(Locale.ROOT);
        if (menor.startsWith("::ffff:")) {
            return isIpv4Literal(menor.substring("::ffff:".length()));
        }
        try {
            InetAddress ip = InetAddress.ofLiteral(value);
            return !(ip instanceof Inet4Address) || ip.getHostAddress().equals(value);
        } catch (IllegalArgumentException e) {
            return false;
        }
    }

    /** Cauda do IPv4-mapeado: literal IPv4 estrito, imune aos truques do parser do JDK. */
    private static boolean isIpv4Literal(String literal) {
        try {
            InetAddress ip = InetAddress.ofLiteral(literal);
            return ip instanceof Inet4Address && ip.getHostAddress().equals(literal);
        } catch (IllegalArgumentException e) {
            return false;
        }
    }
}
