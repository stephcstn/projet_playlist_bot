package fr.univ_poitiers.projet_playlist.controller;

import fr.univ_poitiers.projet_playlist.dto.TrackDto;
import fr.univ_poitiers.projet_playlist.service.TrackService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.io.IOException;
import java.util.List;

@RestController
@RequestMapping("/api/tracks")
public class TrackController {

    @Autowired
    private TrackService trackService;

    @GetMapping
    public List<TrackDto> getAllTracks() throws IOException {
        return trackService.getAllTracks();
    }
}