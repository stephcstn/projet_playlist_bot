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

    @Test
    void adminCanUpdateTrackInSpreadsheet() throws Exception {
        when(googleSheetsService.readRange("Tracks!A2:I")).thenReturn(List.of(
                List.of("t1", "Old Title", "Old Artist", "222", "bob_user", "2026-W52", "FALSE", "2026-12-28T10:00:00Z", "2026-12-28T10:00:00Z")
        ));
        when(googleSheetsService.readRange("Votes!A2:F")).thenReturn(List.of(
                List.of("v1", "t1", "111", "alice_admin", "2026-W52", "2026-12-28T11:00:00Z")
        ));

        mockMvc.perform(put("/api/admin/tracks/t1")
                        .header("Authorization", "Bearer " + adminToken.getToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"New Title\",\"artist\":\"New Artist\",\"week\":\"2026-W53\",\"inWeeklyPlaylist\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value("t1"))
                .andExpect(jsonPath("$.title").value("New Title"))
                .andExpect(jsonPath("$.artist").value("New Artist"))
                .andExpect(jsonPath("$.week").value("2026-W53"))
                .andExpect(jsonPath("$.inWeeklyPlaylist").value(true))
                .andExpect(jsonPath("$.votes").value(1));

        verify(googleSheetsService).updateRow(eq("Tracks!A2:I2"), anyList());
    }

    @Test
    void updateTrackRejectsEmptyFieldsWith400() throws Exception {
        mockMvc.perform(put("/api/admin/tracks/t1")
                        .header("Authorization", "Bearer " + adminToken.getToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"   \",\"artist\":\"Artist\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").exists());
    }

    @Test
    void adminCanDeleteTrackAndItsVotes() throws Exception {
        when(googleSheetsService.readRange("Tracks!A2:I")).thenReturn(List.of(
                List.of("t1", "Track 1", "Artist 1", "222", "bob_user", "2026-W52", "FALSE", "2026-12-28T10:00:00Z", "2026-12-28T10:00:00Z")
        ));
        when(googleSheetsService.readRange("Votes!A2:F")).thenReturn(List.of(
                List.of("v1", "t1", "111", "alice_admin", "2026-W52", "2026-12-28T11:00:00Z")
        ));

        mockMvc.perform(delete("/api/admin/tracks/t1")
                        .header("Authorization", "Bearer " + adminToken.getToken()))
                .andExpect(status().isNoContent());

        verify(googleSheetsService).deleteRow("Votes", 1);
        verify(googleSheetsService).deleteRow("Tracks", 1);
    }

    @Test
    void adminCanListUpdateAndDeleteVotes() throws Exception {
        when(googleSheetsService.readRange("Tracks!A2:I")).thenReturn(List.of(
                List.of("t1", "One More Time", "Daft Punk", "222", "bob_user", "2026-W52", "TRUE", "2026-12-28T10:00:00Z", "2026-12-28T10:00:00Z"),
                List.of("t2", "Around the World", "Daft Punk", "333", "charlie", "2026-W52", "FALSE", "2026-12-28T10:05:00Z", "2026-12-28T10:05:00Z")
        ));
        when(googleSheetsService.readRange("Votes!A2:F")).thenReturn(List.of(
                List.of("v1", "t1", "111", "alice_admin", "2026-W52", "2026-12-28T11:00:00Z")
        ));

        mockMvc.perform(get("/api/admin/votes")
                        .header("Authorization", "Bearer " + adminToken.getToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].id").value("v1"))
                .andExpect(jsonPath("$[0].trackTitle").value("One More Time"))
                .andExpect(jsonPath("$[0].voterUsername").value("alice_admin"));

        mockMvc.perform(put("/api/admin/votes/v1")
                        .header("Authorization", "Bearer " + adminToken.getToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"trackId\":\"t2\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value("v1"))
                .andExpect(jsonPath("$.trackId").value("t2"))
                .andExpect(jsonPath("$.trackTitle").value("Around the World"));

        verify(googleSheetsService).updateRow(eq("Votes!A2:F2"), anyList());

        mockMvc.perform(delete("/api/admin/votes/v1")
                        .header("Authorization", "Bearer " + adminToken.getToken()))
                .andExpect(status().isNoContent());

        verify(googleSheetsService).deleteRow("Votes", 1);
    }

    @Test
    void updateVoteRejectsDuplicateVoteWith409() throws Exception {
        when(googleSheetsService.readRange("Tracks!A2:I")).thenReturn(List.of(
                List.of("t1", "Track 1", "Artist 1", "222", "bob_user", "2026-W52", "TRUE", "2026-12-28T10:00:00Z", "2026-12-28T10:00:00Z"),
                List.of("t2", "Track 2", "Artist 2", "333", "charlie", "2026-W52", "FALSE", "2026-12-28T10:05:00Z", "2026-12-28T10:05:00Z")
        ));
        when(googleSheetsService.readRange("Votes!A2:F")).thenReturn(List.of(
                List.of("v1", "t1", "111", "alice_admin", "2026-W52", "2026-12-28T11:00:00Z"),
                List.of("v2", "t2", "111", "alice_admin", "2026-W52", "2026-12-28T11:05:00Z")
        ));

        mockMvc.perform(put("/api/admin/votes/v1")
                        .header("Authorization", "Bearer " + adminToken.getToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"trackId\":\"t2\"}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.error").exists());
    }

    @Test
    void nonAdminCannotAccessModerationEndpoints() throws Exception {
        mockMvc.perform(put("/api/admin/tracks/t1")
                        .header("Authorization", "Bearer " + userToken.getToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Hack\",\"artist\":\"Hack\"}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/admin/votes")
                        .header("Authorization", "Bearer " + userToken.getToken()))
                .andExpect(status().isForbidden());

        mockMvc.perform(put("/api/admin/votes/v1")
                        .header("Authorization", "Bearer " + userToken.getToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"trackId\":\"t2\"}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(delete("/api/admin/votes/v1")
                        .header("Authorization", "Bearer " + userToken.getToken()))
                .andExpect(status().isForbidden());
    }
}
