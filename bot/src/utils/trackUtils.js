/**
 * Compare deux morceaux par nombre de votes décroissant, puis par titre alphabétique.
 */
export function compareTracksByVotes(a, b) {
    const votesDiff = (Number(b.votes) || 0) - (Number(a.votes) || 0);
    if (votesDiff !== 0) return votesDiff;
    return (a.title || "").localeCompare(b.title || "", "fr", { sensitivity: "base" });
}

/**
 * Retourne la playlist fixée de la semaine (inWeeklyPlaylist === true).
 * - Si `week` est fourni, filtre exactement sur cette semaine (insensible à la casse).
 * - Sinon, si plusieurs semaines contiennent des morceaux fixés, sélectionne la semaine la plus récente.
 */
export function getWeeklyPlaylist(tracks, week = null) {
    const fixedTracks = tracks.filter((t) => Boolean(t.inWeeklyPlaylist));

    if (fixedTracks.length === 0) {
        return { week: week || null, tracks: [] };
    }

    if (week) {
        const normalizedWeek = week.trim().toLowerCase();
        const filtered = fixedTracks
            .filter((t) => (t.week || "").trim().toLowerCase() === normalizedWeek)
            .sort(compareTracksByVotes);
        return { week: week.trim(), tracks: filtered };
    }

    // Récupérer les semaines renseignées parmi les morceaux fixés
    const weeks = [
        ...new Set(
            fixedTracks
                .map((t) => (t.week || "").trim())
                .filter(Boolean)
        ),
    ].sort((a, b) => b.localeCompare(a, "fr", { numeric: true }));

    if (weeks.length === 0) {
        return { week: null, tracks: [...fixedTracks].sort(compareTracksByVotes) };
    }

    const latestWeek = weeks[0];
    const latestTracks = fixedTracks
        .filter((t) => (t.week || "").trim() === latestWeek)
        .sort(compareTracksByVotes);

    return { week: latestWeek, tracks: latestTracks };
}

/**
 * Retourne le classement des morceaux les plus votés.
 */
export function getTopTracks(tracks, { limit = 10, week = null } = {}) {
    let pool = tracks;

    if (week) {
        const normalizedWeek = week.trim().toLowerCase();
        pool = pool.filter(
            (t) => (t.week || "").trim().toLowerCase() === normalizedWeek
        );
    }

    return [...pool].sort(compareTracksByVotes).slice(0, limit);
}

/**
 * Formate le compteur de votes au singulier ou pluriel.
 */
export function formatVotes(count) {
    const n = Number(count) || 0;
    return `${n} vote${n > 1 ? "s" : ""}`;
}

/**
 * Retourne l'icône de rang pour le classement.
 */
export function formatRank(index) {
    if (index === 0) return "🥇";
    if (index === 1) return "🥈";
    if (index === 2) return "🥉";
    return `**#${index + 1}**`;
}

/**
 * Assemble des lignes dans la limite de caractères d'une description d'Embed Discord (4096).
 */
export function joinLinesWithinLimit(lines, maxLength = 3900) {
    const kept = [];
    let currentLength = 0;

    for (const line of lines) {
        const addition = (kept.length > 0 ? 1 : 0) + line.length;
        if (currentLength + addition > maxLength) {
            const remaining = lines.length - kept.length;
            kept.push(`… et ${remaining} autre${remaining > 1 ? "s" : ""} morceau${remaining > 1 ? "x" : ""}.`);
            break;
        }
        kept.push(line);
        currentLength += addition;
    }

    return kept.join("\n");
}
