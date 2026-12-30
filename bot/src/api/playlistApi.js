import { config } from "../config.js";

/**
 * Récupère l'ensemble des morceaux (et leur nombre de votes) depuis le backend Spring Boot.
 * @param {string} [apiUrl]
 * @returns {Promise<Array<{
 *   id: string,
 *   title: string,
 *   artist: string,
 *   proposerDiscordId: string,
 *   proposerUsername: string,
 *   week: string,
 *   inWeeklyPlaylist: boolean,
 *   createdAt: string,
 *   updatedAt: string,
 *   votes: number
 * }>>}
 */
export async function fetchAllTracks(apiUrl = config.apiUrl) {
    const url = `${apiUrl}/api/tracks`;

    let response;
    try {
        response = await fetch(url, {
            method: "GET",
            headers: { Accept: "application/json" },
            signal: AbortSignal.timeout(10_000),
        });
    } catch (error) {
        throw new Error(
            `Impossible de joindre le serveur API (${url}) : ${error.message}`
        );
    }

    if (!response.ok) {
        throw new Error(
            `Erreur API ${response.status} lors de la récupération des morceaux (${url}).`
        );
    }

    const data = await response.json();
    if (!Array.isArray(data)) {
        throw new Error("Réponse API invalide : une liste de morceaux était attendue.");
    }

    return data;
}

/**
 * Enregistre un vote via le backend Spring Boot (protégé par X-Bot-Api-Key).
 * @param {{ discordId: string, query: string, apiKey: string, apiUrl?: string }} params
 * @returns {Promise<{ ok: boolean, status: number, payload: any }>}
 */
export async function submitVote({
    discordId,
    query,
    apiKey,
    apiUrl = config.apiUrl,
}) {
    const url = `${apiUrl}/api/bot/votes`;

    let response;
    try {
        response = await fetch(url, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Accept: "application/json",
                "X-Bot-Api-Key": apiKey,
            },
            body: JSON.stringify({ discordId, query }),
            signal: AbortSignal.timeout(15_000),
        });
    } catch (error) {
        throw new Error(
            `Impossible de joindre le serveur API (${url}) : ${error.message}`
        );
    }

    const payload = await response.json().catch(() => null);
    return {
        ok: response.ok,
        status: response.status,
        payload,
    };
}