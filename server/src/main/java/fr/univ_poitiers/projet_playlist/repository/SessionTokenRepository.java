package fr.univ_poitiers.projet_playlist.repository;

import fr.univ_poitiers.projet_playlist.model.SessionToken;
import fr.univ_poitiers.projet_playlist.model.User;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface SessionTokenRepository extends JpaRepository<SessionToken, Long> {
    Optional<SessionToken> findByToken(String token);
    List<SessionToken> findAllByUserDiscordId(String discordId);
    List<SessionToken> findByUser(User user);
}