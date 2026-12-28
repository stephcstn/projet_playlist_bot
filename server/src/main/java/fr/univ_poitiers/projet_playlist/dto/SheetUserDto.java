package fr.univ_poitiers.projet_playlist.dto;

public record SheetUserDto(
        String discordId,
        String username,
        String role,
        String createdAt,
        String updatedAt
) {
}
