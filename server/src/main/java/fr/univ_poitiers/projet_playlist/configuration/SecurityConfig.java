package fr.univ_poitiers.projet_playlist.configuration;

import fr.univ_poitiers.projet_playlist.filter.SessionTokenFilter;
import fr.univ_poitiers.projet_playlist.security.OAuth2LoginSuccessHandler;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.annotation.web.configurers.HeadersConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.List;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfig {

    @Autowired
    private SessionTokenFilter sessionTokenFilter;

    @Autowired
    private OAuth2LoginSuccessHandler oAuth2LoginSuccessHandler;

    @Value("${app.frontend-url}") private String frontendUrl;

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOrigins(List.of(frontendUrl));
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("*"));
        config.setAllowCredentials(true); // Pour envoyer le cookie AUTH_TOKEN

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
                .cors(cors -> cors.configurationSource(corsConfigurationSource()))

                .csrf(AbstractHttpConfigurer::disable)

                .headers(headers -> headers
                        .frameOptions(HeadersConfigurer.FrameOptionsConfig::disable)
                )

                .sessionManagement(session -> session
                        .sessionCreationPolicy(SessionCreationPolicy.IF_REQUIRED)
                )

                .authorizeHttpRequests(auth -> auth
                        // Console H2
                        .requestMatchers("/h2-console/**").permitAll()

                        // Ressources statiques et accueil
                        .requestMatchers("/", "/index.html", "/error", "/css/**", "/js/**").permitAll()

                        // Endpoints OAuth2 et connexion
                        .requestMatchers("/login/**", "/oauth2/**").permitAll()

                        // Endpoint public de test
                        .requestMatchers("/api/test/public").permitAll()

                        // Rôle Admin
                        .requestMatchers("/api/admin/**").hasRole("ADMIN")

                        // Liste et fiches des morceaux visibles sans être connecté
                        .requestMatchers(HttpMethod.GET, "/api/tracks/**").permitAll()

                        // Endpoints appelés par le bot Discord (protégés par l'en-tête X-Bot-Api-Key)
                        .requestMatchers(HttpMethod.POST, "/api/bot/tracks", "/api/bot/votes").permitAll()

                        // Le reste nécessite le token de session
                        .anyRequest().authenticated()
                )

                .exceptionHandling(ex -> ex
                        .defaultAuthenticationEntryPointFor(
                                new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED),
                                request -> request.getRequestURI().startsWith("/api/")
                        )
                        .defaultAccessDeniedHandlerFor(
                                (request, response, accessDeniedException) -> {
                                    response.setStatus(HttpStatus.FORBIDDEN.value());
                                    response.setContentType("application/json;charset=UTF-8");
                                    response.getWriter().write("{\"error\":\"Accès réservé aux administrateurs.\"}");
                                },
                                request -> request.getRequestURI().startsWith("/api/")
                        )
                )

                .oauth2Login(oauth2 -> oauth2
                        .successHandler(oAuth2LoginSuccessHandler)
                )

                .addFilterBefore(sessionTokenFilter, UsernamePasswordAuthenticationFilter.class);


        return http.build();
    }
}