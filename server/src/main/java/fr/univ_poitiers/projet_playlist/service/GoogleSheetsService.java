package fr.univ_poitiers.projet_playlist.service;

import com.google.api.services.sheets.v4.Sheets;
import com.google.api.services.sheets.v4.model.ValueRange;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.util.Collections;
import java.util.List;

@Service
public class GoogleSheetsService {

    @Autowired
    private Sheets sheets;

    @Value("${google.sheets.spreadsheet-id}")
    private String spreadsheetId;

    // Lire une plage (ex: "Tracks!A2:I")
    public List<List<Object>> readRange(String range) throws IOException {
        ValueRange response = sheets.spreadsheets().values()
                .get(spreadsheetId, range)
                .execute();
        List<List<Object>> values = response.getValues();
        return values != null ? values : Collections.emptyList();
    }

    // Ajouter une nouvelle ligne à la fin d'un onglet (ex: "Tracks!A:I")
    public void appendRow(String range, List<Object> row) throws IOException {
        ValueRange body = new ValueRange().setValues(List.of(row));
        sheets.spreadsheets().values()
                .append(spreadsheetId, range, body)
                .setValueInputOption("USER_ENTERED")
                .execute();
    }

    // Modifier une ligne précise (ex: "Tracks!A5:I5")
    public void updateRow(String range, List<Object> row) throws IOException {
        ValueRange body = new ValueRange().setValues(List.of(row));
        sheets.spreadsheets().values()
                .update(spreadsheetId, range, body)
                .setValueInputOption("USER_ENTERED")
                .execute();
    }
}