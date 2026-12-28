package fr.univ_poitiers.projet_playlist;

import com.google.api.services.sheets.v4.Sheets;
import fr.univ_poitiers.projet_playlist.model.SessionToken;
import fr.univ_poitiers.projet_playlist.model.User;
import fr.univ_poitiers.projet_playlist.repository.SessionTokenRepository;
import fr.univ_poitiers.projet_playlist.repository.UserRepository;
import fr.univ_poitiers.projet_playlist.service.GoogleSheetsService;
import fr.univ_poitiers.projet_playlist.service.SessionTokenService;
import fr.univ_poitiers.projet_playlist.service.UserService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
class AdminSecurityAndRoleTests {

    @Autowired
    private WebApplicationContext context;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private SessionTokenRepository sessionTokenRepository;

    @Autowired
    private SessionTokenService sessionTokenService;

    @Autowired
    private UserService userService;

    @MockitoBean
    private Sheets sheets;

    @MockitoBean
    private GoogleSheetsService googleSheetsService;

    private MockMvc mockMvc;
    private SessionToken adminToken;
    private SessionToken userToken;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.webAppContextSetup(context)
                .apply(springSecurity())
                .build();

        sessionTokenRepository.deleteAll();
        userRepository.deleteAll();

        User admin = new User();
        admin.setDiscordId("111");
        admin.setUsername("alice_admin");
        admin.setRole("admin");
        admin = userRepository.save(admin);
        adminToken = sessionTokenService.createSession(admin);

        User regularUser = new User();
        regularUser.setDiscordId("222");
        regularUser.setUsername("bob_user");
        regularUser.setRole("user");
        regularUser = userRepository.save(regularUser);
        userToken = sessionTokenService.createSession(regularUser);
    }

    @Test
    void unauthenticatedRequestToAdminRouteReturns401() throws Exception {
        mockMvc.perform(get("/api/admin/users"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void nonAdminUserIsBlockedWith403OnAdminRoutes() throws Exception {
        mockMvc.perform(get("/api/admin/users")
                        .header("Authorization", "Bearer " + userToken.getToken()))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error").exists());

        mockMvc.perform(put("/api/admin/users/222/role")
                        .header("Authorization", "Bearer " + userToken.getToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"role\":\"admin\"}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void adminCanListUsersFromSpreadsheet() throws Exception {
        when(googleSheetsService.readRange("Users!A2:E")).thenReturn(List.of(
                List.of("111", "alice_admin", "admin", "2026-01-01T00:00:00Z", "2026-01-01T00:00:00Z"),
                List.of("222", "bob_user", "user", "2026-01-01T00:00:00Z", "2026-01-01T00:00:00Z")
        ));

        mockMvc.perform(get("/api/admin/users")
                        .header("Authorization", "Bearer " + adminToken.getToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].role").value("admin"))
                .andExpect(jsonPath("$[1].role").value("user"));
    }

    @Test
    void adminCanUpdateUserRoleInSpreadsheetAndH2() throws Exception {
        when(googleSheetsService.readRange("Users!A2:E")).thenReturn(List.of(
                List.of("111", "alice_admin", "admin", "2026-01-01T00:00:00Z", "2026-01-01T00:00:00Z"),
                List.of("222", "bob_user", "user", "2026-01-01T00:00:00Z", "2026-01-01T00:00:00Z")
        ));

        mockMvc.perform(put("/api/admin/users/222/role")
                        .header("Authorization", "Bearer " + adminToken.getToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"role\":\"admin\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.discordId").value("222"))
                .andExpect(jsonPath("$.role").value("admin"));

        verify(googleSheetsService).updateRow(eq("Users!A3:E3"), anyList());
        assertThat(userRepository.findByDiscordId("222").orElseThrow().getRole()).isEqualTo("admin");
    }

    @Test
    void invalidRoleReturns400() throws Exception {
        mockMvc.perform(put("/api/admin/users/222/role")
                        .header("Authorization", "Bearer " + adminToken.getToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"role\":\"superadmin\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void adminCanForceLogoutUser() throws Exception {
        mockMvc.perform(delete("/api/admin/users/222/sessions")
                        .header("Authorization", "Bearer " + adminToken.getToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.revokedSessions").value(1));

        // Le token révoqué ne fonctionne plus
        mockMvc.perform(get("/api/auth/me")
                        .header("Authorization", "Bearer " + userToken.getToken()))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void saveUserReadsRoleFromSpreadsheetAsSourceOfTruth() throws Exception {
        when(googleSheetsService.readRange("Users!A2:E")).thenReturn(List.of(
                List.of("333", "charlie", "admin", "2026-01-01T00:00:00Z", "2026-01-01T00:00:00Z")
        ));

        User saved = userService.saveUser("charlie", "user", "333");
        assertThat(saved.getRole()).isEqualTo("admin");
    }
}
