package fr.univ_poitiers.projet_playlist.service;

import com.google.api.services.sheets.v4.Sheets;
import com.google.api.services.sheets.v4.model.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.util.Collections;
import java.util.List;
import java.util.Optional;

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

    // Crée l'onglet et sa ligne d'en-tête s'ils n'existent pas encore dans le Spreadsheet
    public void ensureSheetExists(String sheetName, List<Object> headers) throws IOException {
        Optional<Integer> sheetId = findSheetIdByTitle(sheetName);
        if (sheetId.isEmpty()) {
            AddSheetRequest addSheetRequest = new AddSheetRequest()
                    .setProperties(new SheetProperties().setTitle(sheetName));
            BatchUpdateSpreadsheetRequest batchRequest = new BatchUpdateSpreadsheetRequest()
                    .setRequests(List.of(new Request().setAddSheet(addSheetRequest)));

            sheets.spreadsheets().batchUpdate(spreadsheetId, batchRequest).execute();
            updateRow(sheetName + "!A1", headers);
            return;
        }

        List<List<Object>> firstRow = readRange(sheetName + "!1:1");
        if (firstRow.isEmpty() || firstRow.get(0).isEmpty()) {
            updateRow(sheetName + "!A1", headers);
        }
    }

    // Supprime une ligne (rowIndexZeroBased = 0 pour la ligne 1, 1 pour la ligne 2, etc.)
    public void deleteRow(String sheetName, int rowIndexZeroBased) throws IOException {
        Integer sheetId = findSheetIdByTitle(sheetName)
                .orElseThrow(() -> new IllegalStateException("Onglet introuvable : " + sheetName));

        DeleteDimensionRequest deleteRequest = new DeleteDimensionRequest()
                .setRange(new DimensionRange()
                        .setSheetId(sheetId)
                        .setDimension("ROWS")
                        .setStartIndex(rowIndexZeroBased)
                        .setEndIndex(rowIndexZeroBased + 1));

        BatchUpdateSpreadsheetRequest batchRequest = new BatchUpdateSpreadsheetRequest()
                .setRequests(List.of(new Request().setDeleteDimension(deleteRequest)));

        sheets.spreadsheets().batchUpdate(spreadsheetId, batchRequest).execute();
    }

    private Optional<Integer> findSheetIdByTitle(String sheetName) throws IOException {
        Spreadsheet spreadsheet = sheets.spreadsheets()
                .get(spreadsheetId)
                .setFields("sheets.properties(sheetId,title)")
                .execute();

        if (spreadsheet.getSheets() == null) {
            return Optional.empty();
        }

        return spreadsheet.getSheets().stream()
                .map(Sheet::getProperties)
                .filter(props -> props != null && sheetName.equals(props.getTitle()))
                .map(SheetProperties::getSheetId)
                .findFirst();
    }
}