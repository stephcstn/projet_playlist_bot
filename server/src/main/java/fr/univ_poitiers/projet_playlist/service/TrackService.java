package fr.univ_poitiers.projet_playlist.service;

import fr.univ_poitiers.projet_playlist.dto.TrackDto;
import fr.univ_poitiers.projet_playlist.dto.VoteDto;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.time.temporal.WeekFields;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.NoSuchElementException;
import java.util.Set;
import java.util.UUID;

@Service
public class TrackService {

    private static final int MAX_FIELD_LENGTH = 150;
    private static final int VOTE_COL_TRACK_ID = 1;         // Colonne B (confirmé)
    private static final int VOTE_COL_VOTER_DISCORD_ID = 2; // Colonne C (à vérifier dans Votes!A1:F1)

    private final Object voteLock = new Object();

    @Autowired
    private GoogleSheetsService sheetsService;

    public record VoteResult(TrackDto track, String voteId) {}

    public static class SelfVoteException extends RuntimeException {
        public SelfVoteException(String message) {
            super(message);
        }
    }

    public static class DuplicateVoteException extends RuntimeException {
        public DuplicateVoteException(String message) {
            super(message);
        }
    }

    public static class VoteNotFoundException extends RuntimeException {
        public VoteNotFoundException(String message) {
            super(message);
        }
    }

    public List<TrackDto> getAllTracks() throws IOException {
        List<List<Object>> trackRows = sheetsService.readRange("Tracks!A2:I");
        Map<String, Long> voteCounts = loadVoteCounts();

        return trackRows.stream()
                .filter(row -> !getCell(row, 0).isEmpty())
                .map(row -> toTrackDto(row, voteCounts))
                .toList();
    }

    public TrackDto setWeeklyPlaylist(String trackId, boolean inWeeklyPlaylist) throws IOException {
        List<List<Object>> trackRows = sheetsService.readRange("Tracks!A2:I");
        Map<String, Long> voteCounts = loadVoteCounts();

        for (int i = 0; i < trackRows.size(); i++) {
            List<Object> row = trackRows.get(i);
            if (trackId.equals(getCell(row, 0))) {
                String updatedAt = Instant.now().toString();
                List<Object> updatedRow = List.of(
                        getCell(row, 0),
                        getCell(row, 1),
                        getCell(row, 2),
                        getCell(row, 3),
                        getCell(row, 4),
                        getCell(row, 5),
                        String.valueOf(inWeeklyPlaylist).toUpperCase(),
                        getCell(row, 7),
                        updatedAt
                );

                int sheetRowNumber = i + 2;
                sheetsService.updateRow("Tracks!A" + sheetRowNumber + ":I" + sheetRowNumber, updatedRow);
                return toTrackDto(updatedRow, voteCounts);
            }
        }

        throw new NoSuchElementException("Morceau introuvable : " + trackId);
    }

    public void deleteTrack(String trackId) throws IOException {
        List<List<Object>> trackRows = sheetsService.readRange("Tracks!A2:I");
        int targetTrackRowIndex = -1;

        for (int i = 0; i < trackRows.size(); i++) {
            if (trackId.equals(getCell(trackRows.get(i), 0))) {
                targetTrackRowIndex = i + 1; // 0-based dans Google Sheets (ligne 2 = index 1)
                break;
            }
        }

        if (targetTrackRowIndex == -1) {
            throw new NoSuchElementException("Morceau introuvable : " + trackId);
        }

        // Supprimer les votes associés de bas en haut pour ne pas décaler les index
        List<List<Object>> voteRows = sheetsService.readRange("Votes!A2:F");
        List<Integer> voteRowIndices = new ArrayList<>();
        for (int i = 0; i < voteRows.size(); i++) {
            if (trackId.equals(getCell(voteRows.get(i), VOTE_COL_TRACK_ID))) {
                voteRowIndices.add(i + 1);
            }
        }
        for (int i = voteRowIndices.size() - 1; i >= 0; i--) {
            sheetsService.deleteRow("Votes", voteRowIndices.get(i));
        }

        sheetsService.deleteRow("Tracks", targetTrackRowIndex);
    }

    public TrackDto updateTrack(String trackId, String rawTitle, String rawArtist, String rawWeek, Boolean inWeeklyPlaylist) throws IOException {
        String title = rawTitle == null ? "" : rawTitle.trim();
        String artist = rawArtist == null ? "" : rawArtist.trim();

        if (title.isEmpty() || artist.isEmpty()) {
            throw new IllegalArgumentException("Le titre et l'artiste sont obligatoires.");
        }
        if (title.length() > MAX_FIELD_LENGTH || artist.length() > MAX_FIELD_LENGTH) {
            throw new IllegalArgumentException("Le titre et l'artiste doivent faire au maximum " + MAX_FIELD_LENGTH + " caractères.");
        }

        List<List<Object>> trackRows = sheetsService.readRange("Tracks!A2:I");
        Map<String, Long> voteCounts = loadVoteCounts();

        for (int i = 0; i < trackRows.size(); i++) {
            List<Object> row = trackRows.get(i);
            if (trackId.equals(getCell(row, 0))) {
                String id = getCell(row, 0);
                String proposerDiscordId = getCell(row, 3);
                String proposerUsername = getCell(row, 4);
                String week = (rawWeek != null && !rawWeek.trim().isEmpty())
                        ? rawWeek.trim()
                        : getCell(row, 5);
                boolean weeklyFlag = inWeeklyPlaylist != null
                        ? inWeeklyPlaylist
                        : Boolean.parseBoolean(getCell(row, 6));
                String createdAt = getCell(row, 7);
                String updatedAt = Instant.now().truncatedTo(ChronoUnit.SECONDS).toString();

                List<Object> updatedSheetRow = List.of(
                        asText(id),
                        asText(title),
                        asText(artist),
                        asText(proposerDiscordId),
                        asText(proposerUsername),
                        asText(week),
                        String.valueOf(weeklyFlag).toUpperCase(),
                        asText(createdAt),
                        asText(updatedAt)
                );

                int sheetRowNumber = i + 2;
                sheetsService.updateRow("Tracks!A" + sheetRowNumber + ":I" + sheetRowNumber, updatedSheetRow);

                return new TrackDto(
                        id,
                        title,
                        artist,
                        proposerDiscordId,
                        proposerUsername,
                        week,
                        weeklyFlag,
                        createdAt,
                        updatedAt,
                        voteCounts.getOrDefault(id.trim(), 0L)
                );
            }
        }

        throw new NoSuchElementException("Morceau introuvable : " + trackId);
    }

    public List<VoteDto> getAllVotes() throws IOException {
        List<List<Object>> trackRows = sheetsService.readRange("Tracks!A2:I");
        List<List<Object>> voteRows = sheetsService.readRange("Votes!A2:F");
        Map<String, List<Object>> tracksById = indexTracksById(trackRows);

        return voteRows.stream()
                .filter(row -> !getCell(row, 0).isEmpty())
                .map(row -> toVoteDto(row, tracksById))
                .toList();
    }

    public VoteDto updateVote(String voteId, String rawTrackId, String rawVoterUsername, String rawWeek) throws IOException {
        String newTrackId = rawTrackId == null ? "" : rawTrackId.trim();
        if (newTrackId.isEmpty()) {
            throw new IllegalArgumentException("Le champ 'trackId' est obligatoire.");
        }

        synchronized (voteLock) {
            List<List<Object>> trackRows = sheetsService.readRange("Tracks!A2:I");
            Map<String, List<Object>> tracksById = indexTracksById(trackRows);
            List<Object> targetTrack = tracksById.get(newTrackId);
            if (targetTrack == null) {
                throw new NoSuchElementException("Morceau introuvable : " + newTrackId);
            }

            List<List<Object>> voteRows = sheetsService.readRange("Votes!A2:F");
            int targetIndex = -1;
            for (int i = 0; i < voteRows.size(); i++) {
                if (voteId.equals(getCell(voteRows.get(i), 0))) {
                    targetIndex = i;
                    break;
                }
            }

            if (targetIndex == -1) {
                throw new NoSuchElementException("Vote introuvable : " + voteId);
            }

            List<Object> existingRow = voteRows.get(targetIndex);
            String voterDiscordId = getCell(existingRow, VOTE_COL_VOTER_DISCORD_ID);

            for (int i = 0; i < voteRows.size(); i++) {
                if (i == targetIndex) continue;
                List<Object> other = voteRows.get(i);
                if (newTrackId.equals(getCell(other, VOTE_COL_TRACK_ID).trim())
                        && voterDiscordId.trim().equals(getCell(other, VOTE_COL_VOTER_DISCORD_ID).trim())) {
                    throw new IllegalStateException("Cet utilisateur a déjà un vote sur ce morceau.");
                }
            }

            String voterUsername = (rawVoterUsername != null && !rawVoterUsername.trim().isEmpty())
                    ? rawVoterUsername.trim()
                    : getCell(existingRow, 3);
            String week = (rawWeek != null && !rawWeek.trim().isEmpty())
                    ? rawWeek.trim()
                    : (!getCell(targetTrack, 5).isEmpty() ? getCell(targetTrack, 5) : getCell(existingRow, 4));
            String createdAt = getCell(existingRow, 5);

            List<Object> updatedSheetRow = List.of(
                    asText(voteId),
                    asText(newTrackId),
                    asText(voterDiscordId),
                    asText(voterUsername),
                    asText(week),
                    asText(createdAt)
            );

            int sheetRowNumber = targetIndex + 2;
            sheetsService.updateRow("Votes!A" + sheetRowNumber + ":F" + sheetRowNumber, updatedSheetRow);

            return new VoteDto(
                    voteId,
                    newTrackId,
                    getCell(targetTrack, 1),
                    getCell(targetTrack, 2),
                    voterDiscordId,
                    voterUsername,
                    week,
                    createdAt
            );
        }
    }

    public void deleteVote(String voteId) throws IOException {
        synchronized (voteLock) {
            List<List<Object>> voteRows = sheetsService.readRange("Votes!A2:F");
            int targetVoteRowIndex = -1;

            for (int i = 0; i < voteRows.size(); i++) {
                if (voteId.equals(getCell(voteRows.get(i), 0))) {
                    targetVoteRowIndex = i + 1; // 0-based dans Google Sheets (ligne 2 = index 1)
                    break;
                }
            }

            if (targetVoteRowIndex == -1) {
                throw new NoSuchElementException("Vote introuvable : " + voteId);
            }

            sheetsService.deleteRow("Votes", targetVoteRowIndex);
        }
    }

    private Map<String, List<Object>> indexTracksById(List<List<Object>> trackRows) {
        Map<String, List<Object>> map = new HashMap<>();
        for (List<Object> row : trackRows) {
            String id = getCell(row, 0).trim();
            if (!id.isEmpty()) {
                map.put(id, row);
            }
        }
        return map;
    }

    private VoteDto toVoteDto(List<Object> row, Map<String, List<Object>> tracksById) {
        String trackId = getCell(row, VOTE_COL_TRACK_ID).trim();
        List<Object> trackRow = tracksById.get(trackId);
        String trackTitle = trackRow != null ? getCell(trackRow, 1) : "(Morceau supprimé)";
        String trackArtist = trackRow != null ? getCell(trackRow, 2) : "";

        return new VoteDto(
                getCell(row, 0),
                trackId,
                trackTitle,
                trackArtist,
                getCell(row, VOTE_COL_VOTER_DISCORD_ID),
                getCell(row, 3),
                getCell(row, 4),
                getCell(row, 5)
        );
    }

    public Set<String> getVotedTrackIds(String voterDiscordId) throws IOException {
        String voterId = voterDiscordId.trim();
        List<List<Object>> voteRows = sheetsService.readRange("Votes!A2:F");
        Set<String> votedIds = new HashSet<>();

        for (List<Object> row : voteRows) {
            String trackId = getCell(row, VOTE_COL_TRACK_ID).trim();
            String rowVoterId = getCell(row, VOTE_COL_VOTER_DISCORD_ID).trim();
            if (!trackId.isEmpty() && voterId.equals(rowVoterId)) {
                votedIds.add(trackId);
            }
        }
        return votedIds;
    }

    public VoteResult voteForTrackById(String trackId, String voterDiscordId, String voterUsername) throws IOException {
        String targetId = trackId.trim();
        String voterId = voterDiscordId.trim();

        synchronized (voteLock) {
            List<List<Object>> trackRows = sheetsService.readRange("Tracks!A2:I");
            List<List<Object>> voteRows = sheetsService.readRange("Votes!A2:F");
            Map<String, Long> voteCounts = countVotes(voteRows);

            TrackDto target = findTrackById(trackRows, voteCounts, targetId);
            if (target == null) {
                throw new NoSuchElementException("Morceau introuvable : " + targetId);
            }

            if (voterId.equals(target.proposerDiscordId().trim())) {
                throw new SelfVoteException("Tu ne peux pas voter pour ton propre morceau.");
            }

            String cleanTargetId = target.id().trim();
            boolean alreadyVoted = voteRows.stream()
                    .anyMatch(row -> cleanTargetId.equals(getCell(row, VOTE_COL_TRACK_ID).trim())
                            && voterId.equals(getCell(row, VOTE_COL_VOTER_DISCORD_ID).trim()));
            if (alreadyVoted) {
                throw new DuplicateVoteException("Tu as déjà voté pour ce morceau.");
            }

            String voteId = UUID.randomUUID().toString();
            String now = Instant.now().truncatedTo(ChronoUnit.SECONDS).toString();
            // Ordre supposé de Votes!A:F : id, trackId, voterDiscordId, voterUsername, week, createdAt
            List<Object> voteRow = List.of(
                    asText(voteId),
                    asText(target.id()),
                    asText(voterId),
                    asText(voterUsername),
                    asText(target.week()),
                    asText(now)
            );
            sheetsService.appendRow("Votes!A:F", voteRow);

            TrackDto updated = new TrackDto(
                    target.id(),
                    target.title(),
                    target.artist(),
                    target.proposerDiscordId(),
                    target.proposerUsername(),
                    target.week(),
                    target.inWeeklyPlaylist(),
                    target.createdAt(),
                    target.updatedAt(),
                    target.votes() + 1
            );
            return new VoteResult(updated, voteId);
        }
    }

    public TrackDto removeVote(String trackId, String voterDiscordId) throws IOException {
        String targetId = trackId.trim();
        String voterId = voterDiscordId.trim();

        synchronized (voteLock) {
            List<List<Object>> trackRows = sheetsService.readRange("Tracks!A2:I");
            List<List<Object>> voteRows = sheetsService.readRange("Votes!A2:F");
            Map<String, Long> voteCounts = countVotes(voteRows);

            TrackDto target = findTrackById(trackRows, voteCounts, targetId);
            if (target == null) {
                throw new NoSuchElementException("Morceau introuvable : " + targetId);
            }

            String cleanTargetId = target.id().trim();
            List<Integer> matchingRowIndices = new ArrayList<>();
            for (int i = 0; i < voteRows.size(); i++) {
                List<Object> row = voteRows.get(i);
                if (cleanTargetId.equals(getCell(row, VOTE_COL_TRACK_ID).trim())
                        && voterId.equals(getCell(row, VOTE_COL_VOTER_DISCORD_ID).trim())) {
                    matchingRowIndices.add(i + 1); // 0-based dans Google Sheets (ligne 2 = index 1)
                }
            }

            if (matchingRowIndices.isEmpty()) {
                throw new VoteNotFoundException("Tu n'as pas encore voté pour ce morceau.");
            }

            // Suppression de bas en haut pour ne pas décaler les index
            for (int i = matchingRowIndices.size() - 1; i >= 0; i--) {
                sheetsService.deleteRow("Votes", matchingRowIndices.get(i));
            }

            long updatedVotes = Math.max(0L, target.votes() - matchingRowIndices.size());
            return new TrackDto(
                    target.id(),
                    target.title(),
                    target.artist(),
                    target.proposerDiscordId(),
                    target.proposerUsername(),
                    target.week(),
                    target.inWeeklyPlaylist(),
                    target.createdAt(),
                    target.updatedAt(),
                    updatedVotes
            );
        }
    }

    private TrackDto findTrackById(List<List<Object>> trackRows, Map<String, Long> voteCounts, String targetId) {
        for (List<Object> row : trackRows) {
            if (targetId.equals(getCell(row, 0).trim())) {
                return toTrackDto(row, voteCounts);
            }
        }
        return null;
    }

    private Map<String, Long> loadVoteCounts() throws IOException {
        return countVotes(sheetsService.readRange("Votes!A2:F"));
    }

    private Map<String, Long> countVotes(List<List<Object>> voteRows) {
        Map<String, Long> voteCounts = new HashMap<>();
        for (List<Object> row : voteRows) {
            String trackId = getCell(row, VOTE_COL_TRACK_ID).trim();
            if (!trackId.isEmpty()) {
                voteCounts.merge(trackId, 1L, Long::sum);
            }
        }
        return voteCounts;
    }

    private TrackDto toTrackDto(List<Object> row, Map<String, Long> voteCounts) {
        String id = getCell(row, 0);
        return new TrackDto(
                id,
                getCell(row, 1),
                getCell(row, 2),
                getCell(row, 3),
                getCell(row, 4),
                getCell(row, 5),
                Boolean.parseBoolean(getCell(row, 6)),
                getCell(row, 7),
                getCell(row, 8),
                voteCounts.getOrDefault(id.trim(), 0L)
        );
    }

    // Évite IndexOutOfBoundsException si une cellule en fin de ligne est vide dans Google Sheets
    private String getCell(List<Object> row, int index) {
        return index < row.size() && row.get(index) != null
                ? row.get(index).toString()
                : "";
    }

    public String getCurrentWeek() {
        LocalDate today = LocalDate.now(ZoneId.of("Europe/Paris"));
        int weekYear = today.get(WeekFields.ISO.weekBasedYear());
        int weekNumber = today.get(WeekFields.ISO.weekOfWeekBasedYear());
        return String.format("%d-W%02d", weekYear, weekNumber);
    }

    public long countUserTracksInWeek(String discordId, String week) throws IOException {
        List<List<Object>> trackRows = sheetsService.readRange("Tracks!A2:I");
        return trackRows.stream()
                .filter(row -> discordId.equals(getCell(row, 3)) && week.equals(getCell(row, 5)))
                .count();
    }

    public TrackDto addTrack(String title, String artist, String discordId, String username, String week) throws IOException {
        String id = UUID.randomUUID().toString();
        String now = Instant.now().truncatedTo(ChronoUnit.SECONDS).toString();
        boolean inWeeklyPlaylist = true;
        List<Object> row = List.of(
                asText(id),
                asText(title),
                asText(artist),
                asText(discordId),
                asText(username),
                asText(week),
                inWeeklyPlaylist,
                asText(now),
                asText(now)
        );
        sheetsService.appendRow("Tracks!A:I", row);
        return new TrackDto(id, title, artist, discordId, username, week, inWeeklyPlaylist, now, now, 0L);
    }

    private String asText(String value) {
        return value == null ? "" : "'" + value;
    }
}