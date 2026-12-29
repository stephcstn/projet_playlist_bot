const API_URL = "http://localhost:8080";

export async function fetchMyVotes() {
    const response = await fetch(`${API_URL}/api/tracks/votes/me`, {
        credentials: "include",
        headers: { Accept: "application/json" },
    });
    if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
    }
    const data = await response.json();
    return Array.isArray(data) ? data : [];
}

export async function submitTrackVote(trackId, alreadyVoted) {
    const response = await fetch(
        `${API_URL}/api/tracks/${encodeURIComponent(trackId)}/vote`,
        {
            method: alreadyVoted ? "DELETE" : "POST",
            credentials: "include",
            headers: { Accept: "application/json" },
        }
    );
    const payload = await response.json().catch(() => null);
    return { ok: response.ok, status: response.status, payload };
}

export function formatVoteError(status, payload) {
    if (payload?.message) {
        return payload.message;
    }
    switch (status) {
        case 401:
            return "Ta session a expiré. Reconnecte-toi avec Discord.";
        case 403:
            return "Action refusée (auto-vote interdit ou compte non autorisé).";
        case 404:
            return "Morceau ou vote introuvable.";
        case 409:
            return "Tu as déjà voté pour ce morceau.";
        default:
            return "Impossible de mettre à jour ton vote pour le moment.";
    }
}