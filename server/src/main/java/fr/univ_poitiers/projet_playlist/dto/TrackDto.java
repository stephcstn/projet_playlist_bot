package fr.univ_poitiers.projet_playlist.dto;

public record TrackDto(
        String id,
        String title,
        String artist,
        String proposerDiscordId,
        String proposerUsername,
        String week,
        boolean inWeeklyPlaylist,
        String createdAt,
        String updatedAt,
        long votes
) {
}