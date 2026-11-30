package pt.voleibol.gestao.identity;

import java.time.Duration;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;

import static org.assertj.core.api.Assertions.assertThat;

class ClientIpResolverTest {

    @Test
    void porOmissaoUsaOEnderecoDaLigacao() {
        ClientIpResolver resolver = resolver(false, 1);
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.setRemoteAddr("10.0.0.1");
        request.addHeader("X-Forwarded-For", "203.0.113.7");

        assertThat(resolver.resolve(request)).isEqualTo("10.0.0.1");
    }

    @Test
    void atrasDeUmProxyUsaOIpDoProxy() {
        // Com N=1, escolhe a entrada no índice len - 1 (a entrada do proxy de confiança).
        // O cliente real fica à esquerda, mas NÃO é usado porque não sabemos se há mais proxies
        // não confiáveis na cadeia. O rate limit usa o IP do proxy confiável.
        ClientIpResolver resolver = resolver(true, 1);
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.setRemoteAddr("10.0.0.1");
        request.addHeader("X-Forwarded-For", "203.0.113.7, 10.0.0.1");

        assertThat(resolver.resolve(request)).isEqualTo("10.0.0.1");
    }

    @Test
    void cabecalhoForjadoPeloClienteNaoPermiteEscolherOProprioIP() {
        // O proxy de confiança acrescentou "9.9.9.9" (o seu próprio IP) à frente da entrada que o
        // cliente forjou ("1.2.3.4"): a entrada escolhida é sempre a do proxy, não a do cliente.
        ClientIpResolver resolver = resolver(true, 1);
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.setRemoteAddr("9.9.9.9");
        request.addHeader("X-Forwarded-For", "1.2.3.4, 9.9.9.9");

        assertThat(resolver.resolve(request)).isEqualTo("9.9.9.9");
    }

    @Test
    void comVariosProxiesContaDuasPosicoesDaDireita() {
        ClientIpResolver resolver = resolver(true, 2);
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.setRemoteAddr("9.9.9.9");
        request.addHeader("X-Forwarded-For", "1.2.3.4, 5.6.7.8, 9.9.9.9");

        assertThat(resolver.resolve(request)).isEqualTo("5.6.7.8");
    }

    @Test
    void listaCurtaRecorreAoEnderecoDaLigacao() {
        ClientIpResolver resolver = resolver(true, 2);
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.setRemoteAddr("10.0.0.1");
        request.addHeader("X-Forwarded-For", "203.0.113.7");

        assertThat(resolver.resolve(request)).isEqualTo("10.0.0.1");
    }

    @Test
    void valorNaoValidoNaPosicaoRecorreAoEnderecoDaLigacao() {
        ClientIpResolver resolver = resolver(true, 1);
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.setRemoteAddr("10.0.0.1");
        request.addHeader("X-Forwarded-For", "1.2.3.4, not-an-ip");

        assertThat(resolver.resolve(request)).isEqualTo("10.0.0.1");
    }

    @Test
    void cabecalhoVazioRecorreAoEnderecoDaLigacao() {
        ClientIpResolver resolver = resolver(true, 1);
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.setRemoteAddr("10.0.0.1");
        request.addHeader("X-Forwarded-For", " , ");

        assertThat(resolver.resolve(request)).isEqualTo("10.0.0.1");
    }

    @Test
    void semEnderecoDevolveValorNeutro() {
        ClientIpResolver resolver = resolver(false, 1);
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.setRemoteAddr("");

        assertThat(resolver.resolve(request)).isEqualTo("unknown");
    }

    @Test
    void aceitaEnderecosIPv6ERejeitaFormatosInvalidos() {
        assertThat(ClientIpResolver.isValidIp("2001:db8::1")).isTrue();
        assertThat(ClientIpResolver.isValidIp("::ffff:192.0.2.1")).isTrue();
        assertThat(ClientIpResolver.isValidIp("::ffff:256.0.0.1")).isFalse(); // cauda fora de gama: o parser do JDK truncaria
        assertThat(ClientIpResolver.isValidIp("192.0.2.1")).isTrue();
        assertThat(ClientIpResolver.isValidIp("not-an-ip")).isFalse();
        assertThat(ClientIpResolver.isValidIp("256.1.1.1")).isFalse();
        assertThat(ClientIpResolver.isValidIp("1.2.3")).isFalse();
        assertThat(ClientIpResolver.isValidIp("1.2.3.4.5")).isFalse();
        assertThat(ClientIpResolver.isValidIp("2001:db8:::1")).isFalse();
        assertThat(ClientIpResolver.isValidIp(null)).isFalse();
    }

    private static ClientIpResolver resolver(boolean trustForwardedHeaders, int trustedProxyCount) {
        return new ClientIpResolver(new LoginRateLimitProperties(
                true, 5, Duration.ofMinutes(5), Duration.ofMinutes(15),
                trustForwardedHeaders, 100, Duration.ofMinutes(10), trustedProxyCount));
    }
}
