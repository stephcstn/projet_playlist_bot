package fr.univ_poitiers.projet_playlist.dto;

public record VoteUpdateRequest(
        String trackId,
        String voterUsername,
        String week
) {}
