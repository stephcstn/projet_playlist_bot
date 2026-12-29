import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
    formatRank,
    formatVotes,
    getTopTracks,
    getWeeklyPlaylist,
    joinLinesWithinLimit,
} from "../src/utils/trackUtils.js";
import { buildCommandName } from "../src/config.js";

const SAMPLE_TRACKS = [
    {
        id: "1",
        title: "One More Time",
        artist: "Daft Punk",
        proposerUsername: "alice",
        week: "2026-W51",
        inWeeklyPlaylist: true,
        votes: 3,
    },
    {
        id: "2",
        title: "Bohemian Rhapsody",
        artist: "Queen",
        proposerUsername: "bob",
        week: "2026-W52",
        inWeeklyPlaylist: true,
        votes: 8,
    },
    {
        id: "3",
        title: "Around the World",
        artist: "Daft Punk",
        proposerUsername: "charlie",
        week: "2026-W52",
        inWeeklyPlaylist: true,
        votes: 8,
    },
    {
        id: "4",
        title: "Blinding Lights",
        artist: "The Weeknd",
        proposerUsername: "dana",
        week: "2026-W52",
        inWeeklyPlaylist: false,
        votes: 12,
    },
];

describe("buildCommandName", () => {
    it("préfixe correctement les commandes", () => {
        assert.equal(buildCommandName("playlist", "promo"), "promo-playlist");
        assert.equal(buildCommandName("top", "promo"), "promo-top");
    });

    it("retourne le nom de base si le préfixe est vide", () => {
        assert.equal(buildCommandName("playlist", ""), "playlist");
    });
});

describe("getWeeklyPlaylist", () => {
    it("sélectionne la semaine la plus récente parmi les morceaux fixés et trie par votes puis titre", () => {
        const result = getWeeklyPlaylist(SAMPLE_TRACKS);
        assert.equal(result.week, "2026-W52");
        assert.deepEqual(
            result.tracks.map((t) => t.id),
            ["3", "2"] // 8 votes chacun -> tri alphabétique : Around the World avant Bohemian Rhapsody
        );
    });

    it("filtre sur une semaine précise demandée", () => {
        const result = getWeeklyPlaylist(SAMPLE_TRACKS, "2026-W51");
        assert.equal(result.week, "2026-W51");
        assert.deepEqual(
            result.tracks.map((t) => t.id),
            ["1"]
        );
    });

    it("retourne une liste vide si aucun morceau n'est fixé", () => {
        const result = getWeeklyPlaylist([SAMPLE_TRACKS[3]]);
        assert.equal(result.tracks.length, 0);
    });
});

describe("getTopTracks", () => {
    it("trie tous les morceaux par votes décroissants et respecte la limite", () => {
        const top2 = getTopTracks(SAMPLE_TRACKS, { limit: 2 });
        assert.deepEqual(
            top2.map((t) => t.id),
            ["4", "3"]
        );
    });

    it("filtre le top par semaine si demandé", () => {
        const topW51 = getTopTracks(SAMPLE_TRACKS, { week: "2026-W51" });
        assert.deepEqual(
            topW51.map((t) => t.id),
            ["1"]
        );
    });
});

describe("helpers de formatage", () => {
    it("formate les votes au singulier et pluriel", () => {
        assert.equal(formatVotes(0), "0 vote");
        assert.equal(formatVotes(1), "1 vote");
        assert.equal(formatVotes(5), "5 votes");
    });

    it("formate les rangs numérotés", () => {
        assert.equal(formatRank(0), "**1.**");
        assert.equal(formatRank(1), "**2.**");
        assert.equal(formatRank(2), "**3.**");
        assert.equal(formatRank(3), "**4.**");
    });

    it("tronque proprement les descriptions trop longues", () => {
        const lines = ["ligne 1", "ligne 2", "ligne 3"];
        const out = joinLinesWithinLimit(lines, 16);
        assert.match(out, /et 1 autre morceau/);
    });
});
