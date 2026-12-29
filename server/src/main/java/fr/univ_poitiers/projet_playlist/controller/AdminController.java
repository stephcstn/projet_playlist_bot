package fr.univ_poitiers.projet_playlist.controller;

import fr.univ_poitiers.projet_playlist.dto.RoleUpdateRequest;
import fr.univ_poitiers.projet_playlist.dto.SheetUserDto;
import fr.univ_poitiers.projet_playlist.dto.TrackDto;
import fr.univ_poitiers.projet_playlist.dto.TrackUpdateRequest;
import fr.univ_poitiers.projet_playlist.dto.VoteDto;
import fr.univ_poitiers.projet_playlist.dto.VoteUpdateRequest;
import fr.univ_poitiers.projet_playlist.dto.WeeklyPlaylistRequest;
import fr.univ_poitiers.projet_playlist.service.SessionTokenService;
import fr.univ_poitiers.projet_playlist.service.TrackService;
import fr.univ_poitiers.projet_playlist.service.UserService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.io.IOException;
import java.util.List;
import java.util.Map;
import java.util.NoSuchElementException;

@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasRole('ADMIN')")
public class AdminController {

    @Autowired
    private UserService userService;

    @Autowired
    private SessionTokenService sessionTokenService;

    @Autowired
    private TrackService trackService;

    @GetMapping("/users")
    public List<SheetUserDto> getAllUsers() throws IOException {
        return userService.getAllUsersFromSheet();
    }

    @PutMapping("/users/{discordId}/role")
    public ResponseEntity<?> updateUserRole(
            @PathVariable String discordId,
            @RequestBody RoleUpdateRequest request
    ) throws IOException {
        if (request == null || request.role() == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "Le champ 'role' est requis (admin ou user)."));
        }

        try {
            SheetUserDto updated = userService.updateUserRole(discordId, request.role());
            return ResponseEntity.ok(updated);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        } catch (NoSuchElementException e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", e.getMessage()));
        }
    }

    @DeleteMapping("/users/{discordId}/sessions")
    public ResponseEntity<Map<String, Object>> forceLogoutUser(@PathVariable String discordId) {
        int revoked = sessionTokenService.revokeAllSessionsForUser(discordId);
        return ResponseEntity.ok(Map.of(
                "discordId", discordId,
                "revokedSessions", revoked
        ));
    }

    @PutMapping("/tracks/{trackId}/weekly")
    public ResponseEntity<?> setTrackWeeklyStatus(
            @PathVariable String trackId,
            @RequestBody WeeklyPlaylistRequest request
    ) throws IOException {
        if (request == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "Le champ 'inWeeklyPlaylist' est requis."));
        }

        try {
            TrackDto updated = trackService.setWeeklyPlaylist(trackId, request.inWeeklyPlaylist());
            return ResponseEntity.ok(updated);
        } catch (NoSuchElementException e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", e.getMessage()));
        }
    }

    @PutMapping("/tracks/{trackId}")
    public ResponseEntity<?> updateTrack(
            @PathVariable String trackId,
            @RequestBody TrackUpdateRequest request
    ) throws IOException {
        if (request == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "Le corps de la requête est requis."));
        }

        try {
            TrackDto updated = trackService.updateTrack(
                    trackId,
                    request.title(),
                    request.artist(),
                    request.week(),
                    request.inWeeklyPlaylist()
            );
            return ResponseEntity.ok(updated);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        } catch (NoSuchElementException e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", e.getMessage()));
        }
    }

    @DeleteMapping("/tracks/{trackId}")
    public ResponseEntity<?> deleteTrack(@PathVariable String trackId) throws IOException {
        try {
            trackService.deleteTrack(trackId);
            return ResponseEntity.noContent().build();
        } catch (NoSuchElementException e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", e.getMessage()));
        }
    }

    @GetMapping("/votes")
    public List<VoteDto> getAllVotes() throws IOException {
        return trackService.getAllVotes();
    }

    @PutMapping("/votes/{voteId}")
    public ResponseEntity<?> updateVote(
            @PathVariable String voteId,
            @RequestBody VoteUpdateRequest request
    ) throws IOException {
        if (request == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "Le corps de la requête est requis."));
        }

        try {
            VoteDto updated = trackService.updateVote(
                    voteId,
                    request.trackId(),
                    request.voterUsername(),
                    request.week()
            );
            return ResponseEntity.ok(updated);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        } catch (NoSuchElementException e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", e.getMessage()));
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("error", e.getMessage()));
        }
    }

    @DeleteMapping("/votes/{voteId}")
    public ResponseEntity<?> deleteVote(@PathVariable String voteId) throws IOException {
        try {
            trackService.deleteVote(voteId);
            return ResponseEntity.noContent().build();
        } catch (NoSuchElementException e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", e.getMessage()));
        }
    }
}
