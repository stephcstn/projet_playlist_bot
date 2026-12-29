import { useEffect, useState } from "react";
import { fetchMyVotes, formatVoteError, submitTrackVote } from "../api/votes";

const API_URL = "http://localhost:8080";
const MAX_LENGTH = 150;

function formatVotes(count) {
    const n = Number(count) || 0;
    return `${n} vote${n > 1 ? "s" : ""}`;
}

export function ModifierPage({ user }) {
    const [tracks, setTracks] = useState([]);
    const [votedTrackIds, setVotedTrackIds] = useState(() => new Set());
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState(null);

    const [title, setTitle] = useState("");
    const [artist, setArtist] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [formMessage, setFormMessage] = useState(null);

    const [confirmDeleteId, setConfirmDeleteId] = useState(null);
    const [deletingId, setDeletingId] = useState(null);
    const [listMessage, setListMessage] = useState(null);

    const [votingId, setVotingId] = useState(null);
    const [voteMessage, setVoteMessage] = useState(null);

    const currentDiscordId = (user?.discordId || "").trim();

    useEffect(() => {
        let cancelled = false;

        const tracksPromise = fetch(`${API_URL}/api/tracks`, { credentials: "include" })
            .then((res) => {
                if (!res.ok) {
                    throw new Error("Impossible de charger les morceaux.");
                }
                return res.json();
            });

        const votesPromise = currentDiscordId
            ? fetchMyVotes().catch(() => [])
            : Promise.resolve([]);

        Promise.all([tracksPromise, votesPromise])
            .then(([tracksData, votedIds]) => {
                if (cancelled) return;
                setTracks(Array.isArray(tracksData) ? tracksData : []);
                setVotedTrackIds(new Set(votedIds));
            })
            .catch((err) => {
                if (!cancelled) {
                    setLoadError(err.message);
                }
            })
            .finally(() => {
                if (!cancelled) {
                    setLoading(false);
                }
            });

        return () => {
            cancelled = true;
        };
    }, [currentDiscordId]);

    const isOwner = (track) =>
        Boolean(currentDiscordId) &&
        (track.proposerDiscordId || "").trim() === currentDiscordId;

    const myTracks = tracks.filter(isOwner);
    const otherTracks = tracks.filter((track) => !isOwner(track));

    const handleSubmit = async (e) => {
        e.preventDefault();
        setFormMessage(null);

        const cleanTitle = title.trim();
        const cleanArtist = artist.trim();

        if (!cleanTitle || !cleanArtist) {
            setFormMessage({
                type: "error",
                text: "Le titre et l'artiste sont obligatoires.",
            });
            return;
        }

        setSubmitting(true);
        try {
            const response = await fetch(`${API_URL}/api/tracks`, {
                method: "POST",
                credentials: "include",
                headers: {
                    "Content-Type": "application/json",
                    Accept: "application/json",
                },
                body: JSON.stringify({ title: cleanTitle, artist: cleanArtist }),
            });

            const payload = await response.json().catch(() => null);

            if (!response.ok) {
                setFormMessage({
                    type: "error",
                    text:
                        payload?.message ||
                        formatHttpError(response.status, "Impossible d'ajouter le morceau."),
                });
                return;
            }

            if (payload?.track) {
                setTracks((prev) => [payload.track, ...prev]);
            }

            setTitle("");
            setArtist("");
            setFormMessage({
                type: "success",
                text: `Morceau ajouté (${payload.track.week}) · Quota : ${payload.usedThisWeek}/${payload.weeklyQuota}.`,
            });
        } catch {
            setFormMessage({
                type: "error",
                text: "Impossible de joindre le serveur backend.",
            });
        } finally {
            setSubmitting(false);
        }
    };

    const handleDelete = async (track) => {
        setListMessage(null);
        setDeletingId(track.id);

        try {
            const response = await fetch(
                `${API_URL}/api/tracks/${encodeURIComponent(track.id)}`,
                {
                    method: "DELETE",
                    credentials: "include",
                    headers: { Accept: "application/json" },
                }
            );

            if (!response.ok) {
                const payload = await response.json().catch(() => null);
                setListMessage({
                    type: "error",
                    text:
                        payload?.message ||
                        formatHttpError(response.status, "Impossible de supprimer le morceau."),
                });
                return;
            }

            setTracks((prev) => prev.filter((item) => item.id !== track.id));
            setConfirmDeleteId(null);
            setListMessage({
                type: "success",
                text: `« ${track.title} » a bien été supprimé.`,
            });
        } catch {
            setListMessage({
                type: "error",
                text: "Impossible de joindre le serveur backend.",
            });
        } finally {
            setDeletingId(null);
        }
    };

    const handleToggleVote = async (track) => {
        const alreadyVoted = votedTrackIds.has(track.id);
        setVoteMessage(null);
        setVotingId(track.id);

        try {
            const { ok, status, payload } = await submitTrackVote(track.id, alreadyVoted);
            if (!ok) {
                if (payload?.code === "ALREADY_VOTED") {
                    setVotedTrackIds((prev) => new Set(prev).add(track.id));
                } else if (payload?.code === "VOTE_NOT_FOUND") {
                    setVotedTrackIds((prev) => {
                        const next = new Set(prev);
                        next.delete(track.id);
                        return next;
                    });
                }
                setVoteMessage({
                    type: "error",
                    text: formatVoteError(status, payload),
                });
                return;
            }

            if (payload?.track) {
                setTracks((prev) =>
                    prev.map((item) => (item.id === track.id ? payload.track : item))
                );
            }

            setVotedTrackIds((prev) => {
                const next = new Set(prev);
                if (alreadyVoted) {
                    next.delete(track.id);
                } else {
                    next.add(track.id);
                }
                return next;
            });

            setVoteMessage({
                type: "success",
                text: alreadyVoted
                    ? `Vote retiré pour « ${track.title} ».`
                    : `Vote enregistré pour « ${track.title} ».`,
            });
        } catch {
            setVoteMessage({
                type: "error",
                text: "Impossible de joindre le serveur backend.",
            });
        } finally {
            setVotingId(null);
        }
    };

    return (
        <section className="space-y-10">
            <div>
                <h2 className="text-2xl font-bold">Proposer et gérer mes morceaux</h2>
                <p className="text-sm text-slate-400 mt-1">
                    Ajoute un titre, supprime tes propositions ou vote pour celles des autres membres.
                </p>
            </div>

            <form
                onSubmit={handleSubmit}
                className="bg-slate-800 border border-slate-700 rounded-xl p-6 space-y-4"
            >
                <h3 className="text-lg font-semibold text-white">Proposer un morceau</h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                        <label
                            htmlFor="track-title"
                            className="block text-sm font-medium text-slate-300"
                        >
                            Titre
                        </label>
                        <input
                            id="track-title"
                            type="text"
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            maxLength={MAX_LENGTH}
                            required
                            placeholder="Ex: Daisies"
                            className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                    </div>

                    <div className="space-y-1.5">
                        <label
                            htmlFor="track-artist"
                            className="block text-sm font-medium text-slate-300"
                        >
                            Artiste
                        </label>
                        <input
                            id="track-artist"
                            type="text"
                            value={artist}
                            onChange={(e) => setArtist(e.target.value)}
                            maxLength={MAX_LENGTH}
                            required
                            placeholder="Ex: Justin Bieber"
                            className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                    </div>
                </div>

                {formMessage && (
                    <p
                        role="alert"
                        className={`text-sm rounded-lg px-3 py-2 border ${
                            formMessage.type === "success"
                                ? "bg-emerald-600/15 text-emerald-300 border-emerald-500/30"
                                : "bg-red-600/15 text-red-300 border-red-500/30"
                        }`}
                    >
                        {formMessage.text}
                    </p>
                )}

                <div className="flex justify-end">
                    <button
                        type="submit"
                        disabled={submitting}
                        className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium px-5 py-2 rounded-lg transition cursor-pointer"
                    >
                        {submitting ? "Ajout en cours..." : "Ajouter le morceau"}
                    </button>
                </div>
            </form>

            <div className="space-y-4">
                <h3 className="text-lg font-semibold text-white">
                    Mes propositions ({myTracks.length})
                </h3>

                {listMessage && (
                    <p
                        role="alert"
                        className={`text-sm rounded-lg px-3 py-2 border ${
                            listMessage.type === "success"
                                ? "bg-emerald-600/15 text-emerald-300 border-emerald-500/30"
                                : "bg-red-600/15 text-red-300 border-red-500/30"
                        }`}
                    >
                        {listMessage.text}
                    </p>
                )}

                {loading ? (
                    <p className="text-slate-400">Chargement des morceaux...</p>
                ) : loadError ? (
                    <p className="text-red-400">{loadError}</p>
                ) : myTracks.length === 0 ? (
                    <p className="text-slate-400">
                        Tu n'as encore proposé aucun morceau.
                    </p>
                ) : (
                    <ul className="space-y-3">
                        {myTracks.map((track) => {
                            const isConfirming = confirmDeleteId === track.id;
                            const isDeleting = deletingId === track.id;

                            return (
                                <li
                                    key={track.id}
                                    className="bg-slate-800 border border-slate-700 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                                >
                                    <div className="min-w-0">
                                        <p className="font-semibold text-white break-words">
                                            {track.title}
                                        </p>
                                        <p className="text-sm text-slate-400">
                                            {track.artist}
                                            {track.week ? ` · ${track.week}` : ""}
                                        </p>
                                    </div>

                                    <div className="flex items-center gap-3 shrink-0">
                                        <span className="bg-indigo-600/20 text-indigo-300 border border-indigo-500/30 px-3 py-1 rounded-full text-sm font-medium">
                                            {formatVotes(track.votes)}
                                        </span>

                                        {isConfirming ? (
                                            <div className="flex items-center gap-2">
                                                <button
                                                    type="button"
                                                    disabled={isDeleting}
                                                    onClick={() => handleDelete(track)}
                                                    className="bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-sm font-medium px-3 py-1.5 rounded-md transition cursor-pointer"
                                                >
                                                    {isDeleting ? "Suppression..." : "Confirmer"}
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={isDeleting}
                                                    onClick={() => setConfirmDeleteId(null)}
                                                    className="bg-slate-700 hover:bg-slate-600 text-white text-sm px-3 py-1.5 rounded-md transition cursor-pointer"
                                                >
                                                    Annuler
                                                </button>
                                            </div>
                                        ) : (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setListMessage(null);
                                                    setConfirmDeleteId(track.id);
                                                }}
                                                className="bg-red-600/20 hover:bg-red-600 text-red-300 hover:text-white border border-red-500/30 text-sm font-medium px-3 py-1.5 rounded-md transition cursor-pointer"
                                            >
                                                Supprimer
                                            </button>
                                        )}
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </div>

            {!loading && !loadError && (
                <div className="space-y-4">
                    <h3 className="text-lg font-semibold text-white">
                        Propositions des autres membres ({otherTracks.length})
                    </h3>

                    {voteMessage && (
                        <p
                            role="alert"
                            className={`text-sm rounded-lg px-3 py-2 border ${
                                voteMessage.type === "success"
                                    ? "bg-emerald-600/15 text-emerald-300 border-emerald-500/30"
                                    : "bg-red-600/15 text-red-300 border-red-500/30"
                            }`}
                        >
                            {voteMessage.text}
                        </p>
                    )}

                    {otherTracks.length === 0 ? (
                        <p className="text-slate-400">
                            Aucun morceau proposé par d'autres membres pour le moment.
                        </p>
                    ) : (
                        <ul className="space-y-3">
                            {otherTracks.map((track) => {
                                const voted = votedTrackIds.has(track.id);
                                const isVoting = votingId === track.id;

                                return (
                                    <li
                                        key={track.id}
                                        className="bg-slate-800/60 border border-slate-700/80 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                                    >
                                        <div className="min-w-0">
                                            <p className="font-semibold text-white break-words">
                                                {track.title}
                                            </p>
                                            <p className="text-sm text-slate-400">
                                                {track.artist} · proposé par{" "}
                                                <span className="text-slate-300">
                                                    {track.proposerUsername || "Inconnu"}
                                                </span>
                                            </p>
                                        </div>

                                        <div className="flex items-center gap-3 shrink-0">
                                            <span className="bg-indigo-600/20 text-indigo-300 border border-indigo-500/30 px-3 py-1 rounded-full text-sm font-medium">
                                                {formatVotes(track.votes)}
                                            </span>

                                            <button
                                                type="button"
                                                disabled={isVoting}
                                                onClick={() => handleToggleVote(track)}
                                                className={`text-sm font-medium px-3 py-1.5 rounded-md transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                                                    voted
                                                        ? "bg-amber-600/20 hover:bg-amber-600 text-amber-300 hover:text-white border border-amber-500/30"
                                                        : "bg-indigo-600 hover:bg-indigo-500 text-white"
                                                }`}
                                            >
                                                {isVoting
                                                    ? "Mise à jour..."
                                                    : voted
                                                        ? "Retirer mon vote"
                                                        : "Voter"}
                                            </button>
                                        </div>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </div>
            )}
        </section>
    );
}

function formatHttpError(status, fallback) {
    switch (status) {
        case 401:
            return "Ta session a expiré. Reconnecte-toi avec Discord.";
        case 403:
            return "Action non autorisée pour ce compte.";
        case 404:
            return "Morceau introuvable.";
        case 429:
            return "Tu as atteint ton quota de propositions pour cette semaine.";
        default:
            return fallback;
    }
}