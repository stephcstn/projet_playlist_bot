package fr.univ_poitiers.projet_playlist.service;

import fr.univ_poitiers.projet_playlist.dto.TrackDto;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
public class TrackService {

    @Autowired
    private GoogleSheetsService sheetsService;

    public List<TrackDto> getAllTracks() throws IOException {
        List<List<Object>> trackRows = sheetsService.readRange("Tracks!A2:I");
        List<List<Object>> voteRows = sheetsService.readRange("Votes!A2:F");

        // Compter le nombre de votes par track_id (colonne B = index 1 dans Votes)
        Map<String, Long> voteCounts = new HashMap<>();
        for (List<Object> row : voteRows) {
            String trackId = getCell(row, 1);
            if (!trackId.isEmpty()) {
                voteCounts.merge(trackId, 1L, Long::sum);
            }
        }

        return trackRows.stream()
                .filter(row -> !getCell(row, 0).isEmpty())
                .map(row -> {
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
                            voteCounts.getOrDefault(id, 0L)
                    );
                })
                .toList();
    }

    // Évite IndexOutOfBoundsException si une cellule en fin de ligne est vide dans Google Sheets
    private String getCell(List<Object> row, int index) {
        return index < row.size() && row.get(index) != null
                ? row.get(index).toString()
                : "";
    }
}