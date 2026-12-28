package fr.univ_poitiers.projet_playlist.service;

import fr.univ_poitiers.projet_playlist.dto.SheetUserDto;
import fr.univ_poitiers.projet_playlist.model.User;
import fr.univ_poitiers.projet_playlist.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.time.Instant;
import java.util.List;
import java.util.NoSuchElementException;

@Service
public class UserService {

    private static final Logger log = LoggerFactory.getLogger(UserService.class);

    public static final String USERS_SHEET = "Users";
    public static final List<Object> USERS_HEADERS = List.of(
            "discord_id", "username", "role", "created_at", "updated_at"
    );

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private GoogleSheetsService sheetsService;

    public static String normalizeRole(String rawRole) {
        if (rawRole != null && "admin".equalsIgnoreCase(rawRole.trim())) {
            return "admin";
        }
        if (rawRole != null && "user".equalsIgnoreCase(rawRole.trim())) {
            return "user";
        }
        throw new IllegalArgumentException("Rôle invalide : '" + rawRole + "'. Valeurs autorisées : admin, user.");
    }

    public User saveUser(String username, String discordRole, String discordId) {
        String fallbackRole = "admin".equalsIgnoreCase(discordRole) ? "admin" : "user";
        String effectiveRole = syncUserWithSheet(discordId, username, fallbackRole);

        User user = userRepository.findByDiscordId(discordId)
                .orElseGet(() -> {
                    User newUser = new User();
                    newUser.setDiscordId(discordId);
                    return newUser;
                });

        user.setUsername(username);
        user.setRole(effectiveRole);
        return userRepository.save(user);
    }

    public List<SheetUserDto> getAllUsersFromSheet() throws IOException {
        sheetsService.ensureSheetExists(USERS_SHEET, USERS_HEADERS);
        List<List<Object>> rows = sheetsService.readRange(USERS_SHEET + "!A2:E");

        return rows.stream()
                .filter(row -> !getCell(row, 0).isEmpty())
                .map(row -> new SheetUserDto(
                        getCell(row, 0),
                        getCell(row, 1),
                        safeRole(getCell(row, 2), "user"),
                        getCell(row, 3),
                        getCell(row, 4)
                ))
                .toList();
    }

    public SheetUserDto updateUserRole(String discordId, String rawRole) throws IOException {
        String normalizedRole = normalizeRole(rawRole);
        sheetsService.ensureSheetExists(USERS_SHEET, USERS_HEADERS);

        List<List<Object>> rows = sheetsService.readRange(USERS_SHEET + "!A2:E");
        for (int i = 0; i < rows.size(); i++) {
            List<Object> row = rows.get(i);
            if (discordId.equals(getCell(row, 0))) {
                String username = getCell(row, 1);
                String createdAt = getCell(row, 3);
                String updatedAt = Instant.now().toString();
                int sheetRowNumber = i + 2;

                sheetsService.updateRow(
                        USERS_SHEET + "!A" + sheetRowNumber + ":E" + sheetRowNumber,
                        List.of(discordId, username, normalizedRole, createdAt, updatedAt)
                );

                // Met à jour immédiatement le rôle en base H2 si l'utilisateur a une session active
                userRepository.findByDiscordId(discordId).ifPresent(u -> {
                    u.setRole(normalizedRole);
                    userRepository.save(u);
                });

                return new SheetUserDto(discordId, username, normalizedRole, createdAt, updatedAt);
            }
        }

        throw new NoSuchElementException("Utilisateur introuvable : " + discordId);
    }

    private String syncUserWithSheet(String discordId, String username, String fallbackRole) {
        try {
            sheetsService.ensureSheetExists(USERS_SHEET, USERS_HEADERS);
            List<List<Object>> rows = sheetsService.readRange(USERS_SHEET + "!A2:E");

            for (int i = 0; i < rows.size(); i++) {
                List<Object> row = rows.get(i);
                if (discordId.equals(getCell(row, 0))) {
                    String existingUsername = getCell(row, 1);
                    String sheetRole = safeRole(getCell(row, 2), fallbackRole);
                    String createdAt = getCell(row, 3);

                    // Met à jour le pseudo dans le Spreadsheet s'il a changé sur Discord
                    if (!username.equals(existingUsername) || getCell(row, 2).isEmpty()) {
                        int sheetRowNumber = i + 2;
                        sheetsService.updateRow(
                                USERS_SHEET + "!A" + sheetRowNumber + ":E" + sheetRowNumber,
                                List.of(discordId, username, sheetRole, createdAt, Instant.now().toString())
                        );
                    }
                    return sheetRole;
                }
            }

            String now = Instant.now().toString();
            sheetsService.appendRow(
                    USERS_SHEET + "!A:E",
                    List.of(discordId, username, fallbackRole, now, now)
            );
            return fallbackRole;
        } catch (IOException e) {
            log.warn("Impossible de synchroniser l'utilisateur {} avec Google Sheets : {}", discordId, e.getMessage());
            return fallbackRole;
        }
    }

    private String safeRole(String rawRole, String fallback) {
        if ("admin".equalsIgnoreCase(rawRole.trim())) {
            return "admin";
        }
        if ("user".equalsIgnoreCase(rawRole.trim())) {
            return "user";
        }
        return fallback;
    }

    private String getCell(List<Object> row, int index) {
        return index < row.size() && row.get(index) != null
                ? row.get(index).toString()
                : "";
    }
}
