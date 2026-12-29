package fr.univ_poitiers.projet_playlist.controller;

import fr.univ_poitiers.projet_playlist.dto.TrackDto;
import fr.univ_poitiers.projet_playlist.model.User;
import fr.univ_poitiers.projet_playlist.service.TrackService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.io.IOException;
import java.util.List;
import java.util.NoSuchElementException;
import java.util.Optional;

@RestController
@RequestMapping("/api/tracks")
public class TrackController {

    private static final int MAX_FIELD_LENGTH = 150;

    @Autowired
    private TrackService trackService;

    @Value("${app.track.weekly-quota:3}")
    private int weeklyQuota;

    public record CreateTrackRequest(String title, String artist) {}

    public record ErrorResponse(String code, String message) {}

    public record ProposalResponse(TrackDto track, long usedThisWeek, int weeklyQuota) {}

    public record VoteResponse(String voteId, TrackDto track) {}

    public record UnvoteResponse(TrackDto track) {}

    @GetMapping
    public List<TrackDto> getAllTracks() throws IOException {
        return trackService.getAllTracks();
    }

    @GetMapping("/votes/me")
    public ResponseEntity<?> getMyVotes(@AuthenticationPrincipal User user) throws IOException {
        if (user == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(new ErrorResponse("UNAUTHORIZED", "Connexion requise pour consulter tes votes."));
        }

        String discordId = clean(user.getDiscordId());
        if (discordId.isEmpty()) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(new ErrorResponse("MISSING_DISCORD_ID", "Identifiant Discord introuvable sur ton compte."));
        }

        return ResponseEntity.ok(trackService.getVotedTrackIds(discordId));
    }

    @PostMapping
    public ResponseEntity<?> createTrack(
            @AuthenticationPrincipal User user,
            @RequestBody CreateTrackRequest request
    ) throws IOException {
        if (user == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(new ErrorResponse("UNAUTHORIZED", "Connexion requise pour proposer un morceau."));
        }
        String discordId = clean(user.getDiscordId());
        if (discordId.isEmpty()) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(new ErrorResponse("MISSING_DISCORD_ID", "Identifiant Discord introuvable sur ton compte."));
        }
        String title = clean(request.title());
        String artist = clean(request.artist());
        if (title.isEmpty() || artist.isEmpty()) {
            return ResponseEntity.badRequest()
                    .body(new ErrorResponse("INVALID_INPUT", "Le titre et l'artiste sont obligatoires."));
        }
        if (title.length() > MAX_FIELD_LENGTH || artist.length() > MAX_FIELD_LENGTH) {
            return ResponseEntity.badRequest()
                    .body(new ErrorResponse("INVALID_INPUT", "Le titre et l'artiste doivent faire au maximum " + MAX_FIELD_LENGTH + " caractères."));
        }
        String currentWeek = trackService.getCurrentWeek();
        long usedThisWeek = trackService.countUserTracksInWeek(discordId, currentWeek);
        if (usedThisWeek >= weeklyQuota) {
            return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                    .body(new ErrorResponse("QUOTA_EXCEEDED", "Quota atteint : tu as déjà proposé " + usedThisWeek + "/" + weeklyQuota + " morceau(x) pour la semaine " + currentWeek + "."));
        }
        TrackDto created = trackService.addTrack(title, artist, discordId, user.getUsername(), currentWeek);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(new ProposalResponse(created, usedThisWeek + 1, weeklyQuota));
    }

    @DeleteMapping("/{trackId}")
    public ResponseEntity<?> deleteTrack(
            @AuthenticationPrincipal User user,
            @PathVariable String trackId
    ) throws IOException {
        if (user == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(new ErrorResponse("UNAUTHORIZED", "Connexion requise pour supprimer un morceau."));
        }
        String discordId = clean(user.getDiscordId());
        String id = clean(trackId);
        if (id.isEmpty()) {
            return ResponseEntity.badRequest()
                    .body(new ErrorResponse("INVALID_INPUT", "Identifiant de morceau invalide."));
        }
        Optional<TrackDto> targetOpt = trackService.getAllTracks().stream()
                .filter(track -> id.equals(clean(track.id())))
                .findFirst();
        if (targetOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(new ErrorResponse("TRACK_NOT_FOUND", "Morceau introuvable."));
        }
        String ownerDiscordId = clean(targetOpt.get().proposerDiscordId());
        if (discordId.isEmpty() || !discordId.equals(ownerDiscordId)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(new ErrorResponse("FORBIDDEN", "Tu ne peux supprimer que tes propres morceaux."));
        }
        try {
            trackService.deleteTrack(targetOpt.get().id());
            return ResponseEntity.noContent().build();
        } catch (NoSuchElementException e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(new ErrorResponse("TRACK_NOT_FOUND", e.getMessage()));
        }
    }

    @PostMapping("/{trackId}/vote")
    public ResponseEntity<?> voteForTrack(
            @AuthenticationPrincipal User user,
            @PathVariable String trackId
    ) throws IOException {
        if (user == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(new ErrorResponse("UNAUTHORIZED", "Connexion requise pour voter."));
        }
        String discordId = clean(user.getDiscordId());
        if (discordId.isEmpty()) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(new ErrorResponse("MISSING_DISCORD_ID", "Identifiant Discord introuvable sur ton compte."));
        }
        String id = clean(trackId);
        if (id.isEmpty()) {
            return ResponseEntity.badRequest()
                    .body(new ErrorResponse("INVALID_INPUT", "Identifiant de morceau invalide."));
        }
        try {
            TrackService.VoteResult result = trackService.voteForTrackById(id, discordId, user.getUsername());
            return ResponseEntity.status(HttpStatus.CREATED)
                    .body(new VoteResponse(result.voteId(), result.track()));
        } catch (NoSuchElementException e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(new ErrorResponse("TRACK_NOT_FOUND", e.getMessage()));
        } catch (TrackService.SelfVoteException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(new ErrorResponse("SELF_VOTE_FORBIDDEN", e.getMessage()));
        } catch (TrackService.DuplicateVoteException e) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(new ErrorResponse("ALREADY_VOTED", e.getMessage()));
        }
    }

    @DeleteMapping("/{trackId}/vote")
    public ResponseEntity<?> removeVote(
            @AuthenticationPrincipal User user,
            @PathVariable String trackId
    ) throws IOException {
        if (user == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(new ErrorResponse("UNAUTHORIZED", "Connexion requise pour retirer ton vote."));
        }
        String discordId = clean(user.getDiscordId());
        if (discordId.isEmpty()) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(new ErrorResponse("MISSING_DISCORD_ID", "Identifiant Discord introuvable sur ton compte."));
        }
        String id = clean(trackId);
        if (id.isEmpty()) {
            return ResponseEntity.badRequest()
                    .body(new ErrorResponse("INVALID_INPUT", "Identifiant de morceau invalide."));
        }
        try {
            TrackDto updated = trackService.removeVote(id, discordId);
            return ResponseEntity.ok(new UnvoteResponse(updated));
        } catch (NoSuchElementException e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(new ErrorResponse("TRACK_NOT_FOUND", e.getMessage()));
        } catch (TrackService.VoteNotFoundException e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(new ErrorResponse("VOTE_NOT_FOUND", e.getMessage()));
        }
    }

    private String clean(String value) {
        return value == null ? "" : value.trim();
    }
}