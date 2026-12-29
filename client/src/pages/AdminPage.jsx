import { useCallback, useEffect, useMemo, useState } from "react";
import {
    ConfirmDeleteModal,
    EditTrackModal,
    EditVoteModal,
} from "../components/AdminModerationModals";

const API_URL = "http://localhost:8080";

function formatDate(value) {
    if (!value) return "—";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    const hasTime = value.includes("T") || value.includes(":");
    return date.toLocaleString("fr-FR", {
        dateStyle: "short",
        ...(hasTime ? { timeStyle: "short" } : {}),
    });
}

async function parseErrorMessage(response, fallback) {
    try {
        const body = await response.json();
        if (body?.error) return body.error;
        if (body?.message) return body.message;
    } catch {
        // Réponse non JSON
    }
    return fallback;
}

export function AdminPage() {
    const [activeTab, setActiveTab] = useState("tracks");
    const [tracks, setTracks] = useState([]);
    const [votes, setVotes] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState(null);
    const [feedback, setFeedback] = useState(null);

    const [trackQuery, setTrackQuery] = useState("");
    const [weekFilter, setWeekFilter] = useState("all");
    const [voteQuery, setVoteQuery] = useState("");

    const [editingTrack, setEditingTrack] = useState(null);
    const [deletingTrack, setDeletingTrack] = useState(null);
    const [editingVote, setEditingVote] = useState(null);
    const [deletingVote, setDeletingVote] = useState(null);

    const [submitting, setSubmitting] = useState(false);
    const [modalError, setModalError] = useState(null);

    const loadModerationData = useCallback(async () => {
        const [tracksRes, votesRes] = await Promise.all([
            fetch(`${API_URL}/api/tracks`, { credentials: "include" }),
            fetch(`${API_URL}/api/admin/votes`, { credentials: "include" }),
        ]);

        if (!tracksRes.ok) {
            throw new Error(
                await parseErrorMessage(tracksRes, "Impossible de charger les morceaux.")
            );
        }
        if (!votesRes.ok) {
            throw new Error(
                await parseErrorMessage(votesRes, "Impossible de charger les votes.")
            );
        }

        const [tracksData, votesData] = await Promise.all([
            tracksRes.json(),
            votesRes.json(),
        ]);

        return {
            tracks: Array.isArray(tracksData) ? tracksData : [],
            votes: Array.isArray(votesData) ? votesData : [],
        };
    }, []);

    useEffect(() => {
        let cancelled = false;

        loadModerationData()
            .then((data) => {
                if (cancelled) return;
                setTracks(data.tracks);
                setVotes(data.votes);
                setError(null);
            })
            .catch((err) => {
                if (cancelled) return;
                setError(err.message || "Erreur lors du chargement des données de modération.");
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });

        return () => {
            cancelled = true;
        };
    }, [loadModerationData]);

    const handleRefresh = async () => {
        setRefreshing(true);
        setError(null);
        try {
            const data = await loadModerationData();
            setTracks(data.tracks);
            setVotes(data.votes);
        } catch (err) {
            setError(err.message || "Erreur lors du chargement des données de modération.");
        } finally {
            setRefreshing(false);
        }
    };

    const availableWeeks = useMemo(() => {
        const weeks = new Set(tracks.map((t) => (t.week || "").trim()).filter(Boolean));
        return [...weeks].sort((a, b) => b.localeCompare(a, "fr", { numeric: true }));
    }, [tracks]);

    const filteredTracks = useMemo(() => {
        const q = trackQuery.trim().toLowerCase();
        return tracks.filter((track) => {
            if (weekFilter !== "all" && (track.week || "").trim() !== weekFilter) {
                return false;
            }
            if (!q) return true;
            return [track.title, track.artist, track.proposerUsername, track.week]
                .some((field) => (field || "").toLowerCase().includes(q));
        });
    }, [tracks, trackQuery, weekFilter]);

    const filteredVotes = useMemo(() => {
        const q = voteQuery.trim().toLowerCase();
        if (!q) return votes;
        return votes.filter((vote) =>
            [
                vote.voterUsername,
                vote.voterDiscordId,
                vote.trackTitle,
                vote.trackArtist,
                vote.week,
            ].some((field) => (field || "").toLowerCase().includes(q))
        );
    }, [votes, voteQuery]);

    const weeklyCount = useMemo(
        () => tracks.filter((t) => Boolean(t.inWeeklyPlaylist)).length,
        [tracks]
    );

    const handleSaveTrack = async (payload) => {
        if (!editingTrack) return;
        setSubmitting(true);
        setModalError(null);

        try {
            const res = await fetch(
                `${API_URL}/api/admin/tracks/${encodeURIComponent(editingTrack.id)}`,
                {
                    method: "PUT",
                    credentials: "include",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(payload),
                }
            );

            if (!res.ok) {
                throw new Error(
                    await parseErrorMessage(res, "Impossible de modifier ce morceau.")
                );
            }

            const updated = await res.json();
            setTracks((prev) =>
                prev.map((t) => (t.id === updated.id ? updated : t))
            );
            setVotes((prev) =>
                prev.map((v) =>
                    v.trackId === updated.id
                        ? { ...v, trackTitle: updated.title, trackArtist: updated.artist }
                        : v
                )
            );
            setEditingTrack(null);
            setFeedback(`Morceau « ${updated.title} » mis à jour.`);
        } catch (err) {
            setModalError(err.message);
        } finally {
            setSubmitting(false);
        }
    };

    const handleConfirmDeleteTrack = async () => {
        if (!deletingTrack) return;
        setSubmitting(true);
        setError(null);

        try {
            const res = await fetch(
                `${API_URL}/api/admin/tracks/${encodeURIComponent(deletingTrack.id)}`,
                {
                    method: "DELETE",
                    credentials: "include",
                }
            );

            if (!res.ok) {
                throw new Error(
                    await parseErrorMessage(res, "Impossible de supprimer ce morceau.")
                );
            }

            const deletedId = deletingTrack.id;
            const deletedTitle = deletingTrack.title;
            setTracks((prev) => prev.filter((t) => t.id !== deletedId));
            setVotes((prev) => prev.filter((v) => v.trackId !== deletedId));
            setDeletingTrack(null);
            setFeedback(`Morceau « ${deletedTitle} » et ses votes associés supprimés.`);
        } catch (err) {
            setError(err.message);
            setDeletingTrack(null);
        } finally {
            setSubmitting(false);
        }
    };

    const handleSaveVote = async (payload) => {
        if (!editingVote) return;
        setSubmitting(true);
        setModalError(null);

        try {
            const res = await fetch(
                `${API_URL}/api/admin/votes/${encodeURIComponent(editingVote.id)}`,
                {
                    method: "PUT",
                    credentials: "include",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(payload),
                }
            );

            if (!res.ok) {
                throw new Error(
                    await parseErrorMessage(res, "Impossible de modifier ce vote.")
                );
            }

            const previousTrackId = editingVote.trackId;
            const updated = await res.json();

            setVotes((prev) =>
                prev.map((v) => (v.id === updated.id ? updated : v))
            );
            if (previousTrackId !== updated.trackId) {
                setTracks((prev) =>
                    prev.map((t) => {
                        if (t.id === previousTrackId) {
                            return { ...t, votes: Math.max(0, (t.votes || 0) - 1) };
                        }
                        if (t.id === updated.trackId) {
                            return { ...t, votes: (t.votes || 0) + 1 };
                        }
                        return t;
                    })
                );
            }
            setEditingVote(null);
            setFeedback(`Vote de ${updated.voterUsername || updated.voterDiscordId} mis à jour.`);
        } catch (err) {
            setModalError(err.message);
        } finally {
            setSubmitting(false);
        }
    };

    const handleConfirmDeleteVote = async () => {
        if (!deletingVote) return;
        setSubmitting(true);
        setError(null);

        try {
            const res = await fetch(
                `${API_URL}/api/admin/votes/${encodeURIComponent(deletingVote.id)}`,
                {
                    method: "DELETE",
                    credentials: "include",
                }
            );

            if (!res.ok) {
                throw new Error(
                    await parseErrorMessage(res, "Impossible de supprimer ce vote.")
                );
            }

            const deletedVote = deletingVote;
            setVotes((prev) => prev.filter((v) => v.id !== deletedVote.id));
            setTracks((prev) =>
                prev.map((t) =>
                    t.id === deletedVote.trackId
                        ? { ...t, votes: Math.max(0, (t.votes || 0) - 1) }
                        : t
                )
            );
            setDeletingVote(null);
            setFeedback(
                `Vote de ${deletedVote.voterUsername || deletedVote.voterDiscordId} supprimé.`
            );
        } catch (err) {
            setError(err.message);
            setDeletingVote(null);
        } finally {
            setSubmitting(false);
        }
    };

    if (loading) {
        return <p className="text-slate-400">Chargement de l'espace de modération...</p>;
    }

    return (
        <section className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h2 className="text-2xl font-bold text-white">
                        Modération Admin
                    </h2>
                    <p className="text-sm text-slate-400 mt-1">
                        Modifier ou supprimer n'importe quel morceau ou vote de la promo.
                    </p>
                </div>

                <button
                    type="button"
                    onClick={handleRefresh}
                    disabled={refreshing}
                    className="self-start sm:self-auto bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-sm font-medium px-3.5 py-2 rounded-lg transition cursor-pointer disabled:opacity-50"
                >
                    {refreshing ? "Actualisation..." : "Actualiser"}
                </button>
            </div>

            {/* Statistiques rapides */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="bg-slate-800/80 border border-slate-700 rounded-lg p-4">
                    <p className="text-xs uppercase tracking-wide text-slate-400">Morceaux</p>
                    <p className="text-2xl font-bold text-white mt-1">{tracks.length}</p>
                </div>
                <div className="bg-slate-800/80 border border-slate-700 rounded-lg p-4">
                    <p className="text-xs uppercase tracking-wide text-slate-400">Playlist fixée</p>
                    <p className="text-2xl font-bold text-emerald-400 mt-1">{weeklyCount}</p>
                </div>
                <div className="bg-slate-800/80 border border-slate-700 rounded-lg p-4">
                    <p className="text-xs uppercase tracking-wide text-slate-400">Votes totaux</p>
                    <p className="text-2xl font-bold text-indigo-400 mt-1">{votes.length}</p>
                </div>
            </div>

            {/* Messages de retour */}
            {error && (
                <div className="bg-red-500/10 border border-red-500/30 text-red-300 text-sm rounded-lg px-4 py-3 flex items-center justify-between gap-4">
                    <span>{error}</span>
                    <button
                        type="button"
                        onClick={() => setError(null)}
                        className="text-red-300 hover:text-white cursor-pointer"
                        aria-label="Fermer l'erreur"
                    >
                        ×
                    </button>
                </div>
            )}

            {feedback && (
                <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-sm rounded-lg px-4 py-3 flex items-center justify-between gap-4">
                    <span>{feedback}</span>
                    <button
                        type="button"
                        onClick={() => setFeedback(null)}
                        className="text-emerald-300 hover:text-white cursor-pointer"
                        aria-label="Fermer la notification"
                    >
                        ×
                    </button>
                </div>
            )}

            {/* Onglets Morceaux / Votes */}
            <div className="flex gap-2 border-b border-slate-800">
                <button
                    type="button"
                    onClick={() => setActiveTab("tracks")}
                    className={`px-4 py-2.5 text-sm font-medium border-b-2 transition cursor-pointer ${
                        activeTab === "tracks"
                            ? "border-indigo-500 text-white"
                            : "border-transparent text-slate-400 hover:text-slate-200"
                    }`}
                >
                    Morceaux ({tracks.length})
                </button>
                <button
                    type="button"
                    onClick={() => setActiveTab("votes")}
                    className={`px-4 py-2.5 text-sm font-medium border-b-2 transition cursor-pointer ${
                        activeTab === "votes"
                            ? "border-indigo-500 text-white"
                            : "border-transparent text-slate-400 hover:text-slate-200"
                    }`}
                >
                    Votes ({votes.length})
                </button>
            </div>

            {activeTab === "tracks" ? (
                <div className="space-y-4">
                    <div className="flex flex-col sm:flex-row gap-3">
                        <input
                            type="text"
                            placeholder="Rechercher par titre, artiste, proposant ou semaine..."
                            value={trackQuery}
                            onChange={(e) => setTrackQuery(e.target.value)}
                            className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-400 flex-1"
                        />
                        <select
                            value={weekFilter}
                            onChange={(e) => setWeekFilter(e.target.value)}
                            aria-label="Filtrer par semaine"
                            className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white sm:w-48"
                        >
                            <option value="all">Toutes les semaines</option>
                            {availableWeeks.map((week) => (
                                <option key={week} value={week}>
                                    {week}
                                </option>
                            ))}
                        </select>
                    </div>

                    {filteredTracks.length === 0 ? (
                        <p className="text-slate-400 text-sm py-4">
                            Aucun morceau ne correspond aux filtres.
                        </p>
                    ) : (
                        <ul className="space-y-3">
                            {filteredTracks.map((track) => (
                                <li
                                    key={track.id}
                                    className="bg-slate-800 border border-slate-700 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                                >
                                    <div className="space-y-1 min-w-0">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <p className="font-semibold text-white truncate">
                                                {track.title}
                                            </p>
                                            {track.inWeeklyPlaylist && (
                                                <span className="bg-emerald-600/20 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded-full text-xs font-medium">
                                                    Playlist
                                                </span>
                                            )}
                                            {track.week && (
                                                <span className="bg-slate-700 text-slate-300 px-2 py-0.5 rounded-full text-xs">
                                                    {track.week}
                                                </span>
                                            )}
                                        </div>
                                        <p className="text-sm text-slate-400">
                                            {track.artist} · proposé par{" "}
                                            <span className="text-slate-200">
                                                {track.proposerUsername || "Inconnu"}
                                            </span>{" "}
                                            ·{" "}
                                            <span className="text-indigo-300">
                                                {track.votes} vote{track.votes > 1 ? "s" : ""}
                                            </span>
                                        </p>
                                    </div>

                                    <div className="flex items-center gap-2 shrink-0">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setModalError(null);
                                                setEditingTrack(track);
                                            }}
                                            className="bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border border-indigo-500/30 text-xs font-medium px-3 py-1.5 rounded-lg transition cursor-pointer"
                                        >
                                            Modifier
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setDeletingTrack(track)}
                                            className="bg-red-600/20 hover:bg-red-600/30 text-red-300 border border-red-500/30 text-xs font-medium px-3 py-1.5 rounded-lg transition cursor-pointer"
                                        >
                                            Supprimer
                                        </button>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            ) : (
                <div className="space-y-4">
                    <input
                        type="text"
                        placeholder="Rechercher par votant, morceau, artiste ou semaine..."
                        value={voteQuery}
                        onChange={(e) => setVoteQuery(e.target.value)}
                        className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-400"
                    />

                    {filteredVotes.length === 0 ? (
                        <p className="text-slate-400 text-sm py-4">
                            Aucun vote trouvé.
                        </p>
                    ) : (
                        <ul className="space-y-3">
                            {filteredVotes.map((vote) => (
                                <li
                                    key={vote.id}
                                    className="bg-slate-800 border border-slate-700 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                                >
                                    <div className="space-y-1 min-w-0">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="font-semibold text-white">
                                                {vote.voterUsername || "Utilisateur inconnu"}
                                            </span>
                                            {vote.week && (
                                                <span className="bg-slate-700 text-slate-300 px-2 py-0.5 rounded-full text-xs">
                                                    {vote.week}
                                                </span>
                                            )}
                                            <span className="text-xs text-slate-500">
                                                {formatDate(vote.createdAt)}
                                            </span>
                                        </div>
                                        <p className="text-sm text-slate-300 truncate">
                                            Vote pour{" "}
                                            <span className="text-indigo-300 font-medium">
                                                {vote.trackTitle}
                                            </span>
                                            {vote.trackArtist ? ` — ${vote.trackArtist}` : ""}
                                        </p>
                                    </div>

                                    <div className="flex items-center gap-2 shrink-0">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setModalError(null);
                                                setEditingVote(vote);
                                            }}
                                            className="bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border border-indigo-500/30 text-xs font-medium px-3 py-1.5 rounded-lg transition cursor-pointer"
                                        >
                                            Modifier
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setDeletingVote(vote)}
                                            className="bg-red-600/20 hover:bg-red-600/30 text-red-300 border border-red-500/30 text-xs font-medium px-3 py-1.5 rounded-lg transition cursor-pointer"
                                        >
                                            Supprimer
                                        </button>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            )}

            {editingTrack && (
                <EditTrackModal
                    key={editingTrack.id}
                    track={editingTrack}
                    saving={submitting}
                    error={modalError}
                    onSave={handleSaveTrack}
                    onClose={() => setEditingTrack(null)}
                />
            )}

            {editingVote && (
                <EditVoteModal
                    key={editingVote.id}
                    vote={editingVote}
                    tracks={tracks}
                    saving={submitting}
                    error={modalError}
                    onSave={handleSaveVote}
                    onClose={() => setEditingVote(null)}
                />
            )}

            {deletingTrack && (
                <ConfirmDeleteModal
                    title="Supprimer ce morceau ?"
                    description={`Le morceau « ${deletingTrack.title} » (${deletingTrack.artist}) ainsi que tous ses votes associés seront définitivement supprimés du Google Sheet.`}
                    deleting={submitting}
                    onConfirm={handleConfirmDeleteTrack}
                    onClose={() => setDeletingTrack(null)}
                />
            )}

            {deletingVote && (
                <ConfirmDeleteModal
                    title="Supprimer ce vote ?"
                    description={`Le vote de ${deletingVote.voterUsername || deletingVote.voterDiscordId} pour « ${deletingVote.trackTitle} » sera définitivement supprimé.`}
                    deleting={submitting}
                    onConfirm={handleConfirmDeleteVote}
                    onClose={() => setDeletingVote(null)}
                />
            )}
        </section>
    );
}
