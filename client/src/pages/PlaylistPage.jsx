import { useEffect, useState } from "react";
import { TrackModal } from "../components/TrackModal";
import { fetchMyVotes, formatVoteError, submitTrackVote } from "../api/votes";

const API_URL = "http://localhost:8080";

export function PlaylistPage({ user }) {
    const [tracks, setTracks] = useState([]);
    const [votedTrackIds, setVotedTrackIds] = useState(() => new Set());
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [artistFilter, setArtistFilter] = useState("");
    const [proposerFilter, setProposerFilter] = useState("");
    const [selectedTrackId, setSelectedTrackId] = useState(null);
    const [votingId, setVotingId] = useState(null);
    const [voteMessage, setVoteMessage] = useState(null);

    const currentDiscordId = (user?.discordId || "").trim();

    useEffect(() => {
        let cancelled = false;
        fetch(`${API_URL}/api/tracks`, { credentials: "include" })
            .then((res) => {
                if (!res.ok) throw new Error("Impossible de charger la playlist");
                return res.json();
            })
            .then((data) => {
                if (!cancelled) {
                    setTracks(Array.isArray(data) ? data : []);
                }
            })
            .catch((err) => {
                if (!cancelled) {
                    setError(err.message);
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
    }, []);

    useEffect(() => {
        if (!currentDiscordId) return;
        let cancelled = false;
        fetchMyVotes()
            .then((ids) => {
                if (!cancelled) {
                    setVotedTrackIds(new Set(ids));
                }
            })
            .catch(() => {
                // La playlist reste consultable même si la récupération des votes échoue
            });
        return () => {
            cancelled = true;
        };
    }, [currentDiscordId]);

    const isOwner = (track) =>
        Boolean(currentDiscordId) &&
        (track.proposerDiscordId || "").trim() === currentDiscordId;
    const hasVoted = (trackId) =>
        Boolean(currentDiscordId) && votedTrackIds.has(trackId);
    const handleToggleVote = async (track) => {
        if (!currentDiscordId || isOwner(track)) return;
        const alreadyVoted = hasVoted(track.id);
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
                    trackId: track.id,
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
        } catch {
            setVoteMessage({
                type: "error",
                trackId: track.id,
                text: "Impossible de joindre le serveur backend.",
            });
        } finally {
            setVotingId(null);
        }
    };

    const filteredTracks = tracks.filter((t) => {
        const matchArtist = (t.artist || "").toLowerCase().includes(artistFilter.toLowerCase());
        const matchProposer = (t.proposerUsername || "").toLowerCase().includes(proposerFilter.toLowerCase());
        return matchArtist && matchProposer;
    });

    const selectedTrack = tracks.find((t) => t.id === selectedTrackId) || null;
    const modalVoteError =
        voteMessage?.type === "error" && voteMessage.trackId === selectedTrackId
            ? voteMessage.text
            : null;
    if (loading) return <p className="text-slate-400">Chargement de la playlist...</p>;
    if (error) return <p className="text-red-400">{error}</p>;

    return (
        <section className="space-y-6">
            <h2 className="text-2xl font-bold">Playlist de la semaine</h2>

            {/* Filtres (exigence 3.1) */}
            <div className="flex flex-col sm:flex-row gap-3">
                <input
                    type="text"
                    placeholder="Filtrer par artiste..."
                    value={artistFilter}
                    onChange={(e) => setArtistFilter(e.target.value)}
                    className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-400 flex-1"
                />
                <input
                    type="text"
                    placeholder="Filtrer par proposant..."
                    value={proposerFilter}
                    onChange={(e) => setProposerFilter(e.target.value)}
                    className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-400 flex-1"
                />
            </div>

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

            {/* Liste des morceaux */}
            {filteredTracks.length === 0 ? (
                <p className="text-slate-400">Aucun morceau trouvé.</p>
            ) : (
                <ul className="space-y-3">
                    {filteredTracks.map((track) => {
                        const canVote = Boolean(currentDiscordId) && !isOwner(track);
                        const voted = hasVoted(track.id);
                        const isVoting = votingId === track.id;

                        return (
                            <li
                                key={track.id}
                                className="bg-slate-800 border border-slate-700 hover:border-indigo-500/60 hover:bg-slate-700/60 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition"
                            >
                                <button
                                    type="button"
                                    onClick={() => setSelectedTrackId(track.id)}
                                    className="flex-1 text-left min-w-0 cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-500 rounded"
                                >
                                    <p className="font-semibold text-white break-words">
                                        {track.title}
                                    </p>
                                    <p className="text-sm text-slate-400">
                                        {track.artist} · proposé par{" "}
                                        <span className="text-slate-300">
                                            {track.proposerUsername}
                                        </span>
                                    </p>
                                </button>

                                <div className="flex items-center gap-3 shrink-0">
                                    <span className="bg-indigo-600/20 text-indigo-300 border border-indigo-500/30 px-3 py-1 rounded-full text-sm font-medium">
                                        {track.votes} vote{track.votes > 1 ? "s" : ""}
                                    </span>

                                    {canVote && (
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
                                                ? "..."
                                                : voted
                                                    ? "Retirer mon vote"
                                                    : "Voter"}
                                        </button>
                                    )}
                                </div>
                            </li>
                        );
                    })}
                </ul>
            )}

            <TrackModal
                track={selectedTrack}
                onClose={() => setSelectedTrackId(null)}
                user={user}
                hasVoted={selectedTrack ? hasVoted(selectedTrack.id) : false}
                voting={selectedTrack ? votingId === selectedTrack.id : false}
                onToggleVote={handleToggleVote}
                voteError={modalVoteError}
            />
        </section>
    );
}