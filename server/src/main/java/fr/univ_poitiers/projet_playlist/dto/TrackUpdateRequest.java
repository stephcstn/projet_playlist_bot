package fr.univ_poitiers.projet_playlist.dto;

public record TrackUpdateRequest(
        String title,
        String artist,
        String week,
        Boolean inWeeklyPlaylist
) {}
