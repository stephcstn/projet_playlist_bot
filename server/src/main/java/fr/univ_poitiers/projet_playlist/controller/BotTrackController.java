package fr.univ_poitiers.projet_playlist.controller;

import fr.univ_poitiers.projet_playlist.dto.TrackDto;
import fr.univ_poitiers.projet_playlist.model.User;
import fr.univ_poitiers.projet_playlist.repository.UserRepository;
import fr.univ_poitiers.projet_playlist.service.SessionTokenService;
import fr.univ_poitiers.projet_playlist.service.TrackService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Optional;
import java.util.List;
import java.util.NoSuchElementException;

@RestController
@RequestMapping("/api/bot")
public class BotTrackController {

    private static final int MAX_FIELD_LENGTH = 150;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private SessionTokenService sessionTokenService;

    @Autowired
    private TrackService trackService;

    @Value("${app.bot.api-key:}")
    private String botApiKey;

    @Value("${app.track.weekly-quota:3}")
    private int weeklyQuota;

    public record ProposeTrackRequest(String discordId, String title, String artist) {}

    public record ErrorResponse(String code, String message) {}

    public record ProposalResponse(TrackDto track, long usedThisWeek, int weeklyQuota) {}

    @PostMapping("/tracks")
    public ResponseEntity<?> proposeTrack(
            @RequestHeader(value = "X-Bot-Api-Key", required = false) String apiKey,
            @RequestBody ProposeTrackRequest request
    ) throws IOException {
        if (!isValidApiKey(apiKey)) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(new ErrorResponse("INVALID_BOT_KEY", "Clé API du bot invalide ou non configurée."));
        }

        String discordId = clean(request.discordId());
        String title = clean(request.title());
        String artist = clean(request.artist());

        if (discordId.isEmpty() || title.isEmpty() || artist.isEmpty()) {
            return ResponseEntity.badRequest()
                    .body(new ErrorResponse("INVALID_INPUT", "Le titre, l'artiste et l'identifiant Discord sont obligatoires."));
        }
        if (title.length() > MAX_FIELD_LENGTH || artist.length() > MAX_FIELD_LENGTH) {
            return ResponseEntity.badRequest()
                    .body(new ErrorResponse("INVALID_INPUT", "Le titre et l'artiste doivent faire au maximum " + MAX_FIELD_LENGTH + " caractères."));
        }

        Optional<User> userOpt = userRepository.findByDiscordId(discordId);
        if (userOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(new ErrorResponse("ACCOUNT_NOT_LINKED", "Aucun compte lié trouvé. Connecte-toi d'abord sur le site avec Discord."));
        }

        User user = userOpt.get();
        if (!sessionTokenService.hasValidSession(user)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(new ErrorResponse("TOKEN_EXPIRED", "Ta session a expiré. Reconnecte-toi sur le site avec Discord pour renouveler ton token."));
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

    public record VoteRequest(String discordId, String query) {}

    public record VoteResponse(String voteId, TrackDto track) {}

    public record AmbiguousTrackResponse(String code, String message, List<TrackDto> candidates) {}

    @PostMapping("/votes")
    public ResponseEntity<?> voteTrack(
            @RequestHeader(value = "X-Bot-Api-Key", required = false) String apiKey,
            @RequestBody VoteRequest request
    ) throws IOException {
        if (!isValidApiKey(apiKey)) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(new ErrorResponse("INVALID_BOT_KEY", "Clé API du bot invalide ou non configurée."));
        }
        String discordId = clean(request.discordId());
        String query = clean(request.query());
        if (discordId.isEmpty() || query.isEmpty()) {
            return ResponseEntity.badRequest()
                    .body(new ErrorResponse("INVALID_INPUT", "L'identifiant Discord et le morceau (ID ou titre) sont obligatoires."));
        }
        if (query.length() > MAX_FIELD_LENGTH) {
            return ResponseEntity.badRequest()
                    .body(new ErrorResponse("INVALID_INPUT", "La recherche doit faire au maximum " + MAX_FIELD_LENGTH + " caractères."));
        }
        Optional<User> userOpt = userRepository.findByDiscordId(discordId);
        if (userOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(new ErrorResponse("ACCOUNT_NOT_LINKED", "Aucun compte lié trouvé. Connecte-toi d'abord sur le site avec Discord."));
        }
        User user = userOpt.get();
        if (!sessionTokenService.hasValidSession(user)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(new ErrorResponse("TOKEN_EXPIRED", "Ta session a expiré. Reconnecte-toi sur le site avec Discord pour renouveler ton token."));
        }
        try {
            TrackService.VoteResult result = trackService.voteForTrack(query, discordId, user.getUsername());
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
        } catch (TrackService.AmbiguousTrackException e) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(new AmbiguousTrackResponse("AMBIGUOUS_TRACK", e.getMessage(), e.getCandidates()));
        }
    }

    private boolean isValidApiKey(String providedKey) {
        if (botApiKey == null || botApiKey.isBlank() || providedKey == null || providedKey.isBlank()) {
            return false;
        }
        return MessageDigest.isEqual(
                botApiKey.getBytes(StandardCharsets.UTF_8),
                providedKey.getBytes(StandardCharsets.UTF_8)
        );
    }

    private String clean(String value) {
        return value == null ? "" : value.trim();
    }
}