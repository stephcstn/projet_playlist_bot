package fr.univ_poitiers.projet_playlist.dto;

public record VoteDto(
        String id,
        String trackId,
        String trackTitle,
        String trackArtist,
        String voterDiscordId,
        String voterUsername,
        String week,
        String createdAt
) {}
