package pt.voleibol.gestao.identity;

import java.util.Base64;
import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;

import com.nimbusds.jose.jwk.source.ImmutableSecret;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.factory.PasswordEncoderFactories;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtValidators;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.oauth2.server.resource.authentication.JwtGrantedAuthoritiesConverter;
import org.springframework.security.web.SecurityFilterChain;

import pt.voleibol.gestao.shared.Role;

/**
 * Autenticação por JWT próprio (HS256) assinado pela aplicação, validado como resource server.
 * O segredo é partilhado entre emissão e validação, o que serve um monólito; se o token passar a ser
 * validado por outros serviços, migrar para chaves assimétricas (RS256/ES256) ou para um OIDC externo.
 */
@Configuration
@EnableMethodSecurity
@EnableConfigurationProperties({JwtProperties.class, LoginRateLimitProperties.class, MfaProperties.class})
class SecurityConfig {

    private static final int MIN_SECRET_BYTES = 32;

    @Bean
    PasswordEncoder passwordEncoder() {
        // Delegating: guarda o algoritmo no hash ({bcrypt}...) e permite migrar mais tarde.
        return PasswordEncoderFactories.createDelegatingPasswordEncoder();
    }

    @Bean
    SecretKey jwtSecretKey(JwtProperties properties) {
        byte[] bytes;
        try {
            bytes = Base64.getDecoder().decode(properties.secret());
        } catch (IllegalArgumentException e) {
            throw new IllegalStateException(
                    "app.security.jwt.secret tem de ser Base64 válido. "
                            + "Em desenvolvimento inicia com SPRING_PROFILES_ACTIVE=dev; "
                            + "fora de dev define JWT_SECRET (por exemplo: openssl rand -base64 48).", e);
        }
        if (bytes.length < MIN_SECRET_BYTES) {
            throw new IllegalStateException(
                    "app.security.jwt.secret tem de ter pelo menos " + MIN_SECRET_BYTES + " bytes");
        }
        return new SecretKeySpec(bytes, "HmacSHA256");
    }

    @Bean
    MfaSecretCipher mfaSecretCipher(MfaProperties properties) {
        // Chave separada do segredo JWT: apanhar o JWT_SECRET não expõe os segredos TOTP.
        byte[] bytes;
        try {
            bytes = Base64.getDecoder().decode(properties.secretKey());
        } catch (IllegalArgumentException e) {
            throw new IllegalStateException(
                    "app.security.mfa.secret-key tem de ser Base64 válido. "
                            + "Em desenvolvimento inicia com SPRING_PROFILES_ACTIVE=dev; "
                            + "fora de dev define APP_SECURITY_MFA_SECRET_KEY "
                            + "(por exemplo: openssl rand -base64 32).", e);
        }
        if (bytes.length != MfaSecretCipher.TAMANHO_CHAVE) {
            // Mesma mensagem do construtor da cifra: a chave AES-256 tem de ter exatamente 32 bytes.
            throw new IllegalStateException(MfaSecretCipher.CHAVE_INVALIDA);
        }
        return new MfaSecretCipher(bytes);
    }

    @Bean
    JwtEncoder jwtEncoder(SecretKey jwtSecretKey) {
        return new NimbusJwtEncoder(new ImmutableSecret<>(jwtSecretKey));
    }

    @Bean
    JwtDecoder jwtDecoder(SecretKey jwtSecretKey, JwtProperties properties) {
        NimbusJwtDecoder decoder = NimbusJwtDecoder.withSecretKey(jwtSecretKey)
                .macAlgorithm(MacAlgorithm.HS256)
                .build();
        decoder.setJwtValidator(new DelegatingOAuth2TokenValidator<>(
                JwtValidators.createDefaultWithIssuer(properties.issuer()),   // assinatura, exp, nbf, iss
                new TenantClaimValidator()));
        return decoder;
    }

    @Bean
    JwtAuthenticationConverter jwtAuthenticationConverter() {
        JwtGrantedAuthoritiesConverter authorities = new JwtGrantedAuthoritiesConverter();
        authorities.setAuthoritiesClaimName("roles");
        authorities.setAuthorityPrefix("ROLE_");
        JwtAuthenticationConverter converter = new JwtAuthenticationConverter();
        converter.setJwtGrantedAuthoritiesConverter(authorities);
        return converter;
    }

    @Bean
    SecurityFilterChain securityFilterChain(HttpSecurity http,
                                            JwtAuthenticationConverter jwtAuthenticationConverter) throws Exception {
        http
                // API stateless com JWT no cabeçalho Authorization: sem cookies, sem CSRF
                .csrf(AbstractHttpConfigurer::disable)
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers("/api/v1/ping", "/error").permitAll()
                        .requestMatchers("/api/v1/platform/**").permitAll()
                        .requestMatchers("/api/v1/auth/login", "/api/v1/auth/refresh",
                                "/api/v1/auth/logout").permitAll()
                        // Segundo passo do login: só o token de desafio (de curta duração) abre estas rotas.
                        .requestMatchers("/api/v1/auth/mfa/verify", "/api/v1/auth/mfa/enrollment/setup",
                                "/api/v1/auth/mfa/enrollment/confirm").permitAll()
                        .requestMatchers("/api/v1/auth/invitations/accept", "/api/v1/auth/password/forgot",
                                "/api/v1/auth/password/reset").permitAll()
                        .requestMatchers("/api/v1/users/**").hasAnyRole(Role.codes(Role.MANAGERS).toArray(String[]::new))
                        .anyRequest().authenticated())
                .oauth2ResourceServer(oauth2 -> oauth2
                        .jwt(jwt -> jwt.jwtAuthenticationConverter(jwtAuthenticationConverter)));
        return http.build();
    }
}
