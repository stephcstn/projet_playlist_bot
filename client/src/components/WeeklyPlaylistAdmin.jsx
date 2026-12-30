import { useEffect, useState } from "react";

const API_URL = "http://localhost:8080";

export function WeeklyPlaylistAdmin({ onTrackUpdated }) {
    const [tracks, setTracks] = useState([]);
    const [selectedIds, setSelectedIds] = useState(() => new Set());
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState(null);
    const [message, setMessage] = useState(null);

    useEffect(() => {
        fetch(`${API_URL}/api/tracks`, { credentials: "include" })
            .then((res) => {
                if (!res.ok) throw new Error("Impossible de charger les morceaux.");
                return res.json();
            })
            .then((data) => {
                const list = Array.isArray(data) ? data : [];
                setTracks(list);
                setSelectedIds(
                    new Set(list.filter((t) => t.inWeeklyPlaylist).map((t) => t.id))
                );
            })
            .catch((err) => setError(err.message))
            .finally(() => setLoading(false));
    }, []);

    const toggleTrack = (trackId) => {
        setMessage(null);
        setSelectedIds((prev) => {
            const next = new Set(prev);
            if (next.has(trackId)) {
                next.delete(trackId);
            } else {
                next.add(trackId);
            }
            return next;
        });
    };

    const changedTracks = tracks.filter(
        (track) => selectedIds.has(track.id) !== Boolean(track.inWeeklyPlaylist)
    );

    const handleSave = async () => {
        if (changedTracks.length === 0) return;

        setSaving(true);
        setError(null);
        setMessage(null);

        const updatedById = new Map();

        try {
            for (const track of changedTracks) {
                const inWeeklyPlaylist = selectedIds.has(track.id);
                const res = await fetch(
                    `${API_URL}/api/admin/tracks/${encodeURIComponent(track.id)}/weekly`,
                    {
                        method: "PUT",
                        credentials: "include",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ inWeeklyPlaylist }),
                    }
                );

                if (!res.ok) {
                    const body = await res.json().catch(() => null);
                    throw new Error(
                        body?.error || "Impossible d'enregistrer la sélection."
                    );
                }

                const updated = await res.json();
                updatedById.set(track.id, updated);
                if (onTrackUpdated) {
                    onTrackUpdated(updated);
                }
            }

            setTracks((prev) =>
                prev.map((track) => updatedById.get(track.id) || track)
            );
            setMessage("Playlist de la semaine enregistrée.");
        } catch (err) {
            if (updatedById.size > 0) {
                setTracks((prev) =>
                    prev.map((track) => updatedById.get(track.id) || track)
                );
            }
            setError(err.message);
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return <p className="text-slate-400">Chargement des morceaux...</p>;
    }

    const sortedTracks = [...tracks].sort(
        (a, b) => (Number(b.votes) || 0) - (Number(a.votes) || 0)
    );

    return (
        <section className="space-y-6">
            <div>
                <h2 className="text-2xl font-bold text-white">
                    Playlist de la semaine
                </h2>
                <p className="text-sm text-slate-400 mt-1">
                    Coche les morceaux retenus puis valide la sélection.
                </p>
            </div>

            {error && (
                <p
                    role="alert"
                    className="bg-red-500/10 border border-red-500/30 text-red-300 text-sm rounded-lg px-4 py-3"
                >
                    {error}
                </p>
            )}

            {message && (
                <p
                    role="status"
                    className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-sm rounded-lg px-4 py-3"
                >
                    {message}
                </p>
            )}

            {sortedTracks.length === 0 ? (
                <p className="text-slate-400">Aucun morceau proposé.</p>
            ) : (
                <ul className="space-y-3">
                    {sortedTracks.map((track) => (
                        <li key={track.id}>
                            <label className="bg-slate-800 border border-slate-700 hover:border-indigo-500/60 rounded-lg p-4 flex items-center justify-between gap-4 cursor-pointer transition">
                                <div className="flex items-center gap-3 min-w-0">
                                    <input
                                        type="checkbox"
                                        checked={selectedIds.has(track.id)}
                                        disabled={saving}
                                        onChange={() => toggleTrack(track.id)}
                                        className="h-4 w-4 accent-indigo-500 cursor-pointer shrink-0"
                                    />
                                    <div className="min-w-0">
                                        <p className="font-semibold text-white break-words">
                                            {track.title}
                                        </p>
                                        <p className="text-sm text-slate-400">
                                            {track.artist} · proposé par{" "}
                                            <span className="text-slate-300">
                                                {track.proposerUsername || "Inconnu"}
                                            </span>
                                            {track.week ? ` · ${track.week}` : ""}
                                        </p>
                                    </div>
                                </div>

                                <span className="bg-indigo-600/20 text-indigo-300 border border-indigo-500/30 px-3 py-1 rounded-full text-sm font-medium shrink-0">
                                    {track.votes} vote{track.votes > 1 ? "s" : ""}
                                </span>
                            </label>
                        </li>
                    ))}
                </ul>
            )}

            {sortedTracks.length > 0 && (
                <div className="flex justify-end">
                    <button
                        type="button"
                        disabled={saving || changedTracks.length === 0}
                        onClick={handleSave}
                        className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium px-5 py-2.5 rounded-lg transition cursor-pointer"
                    >
                        {saving ? "Enregistrement..." : "Valider la playlist"}
                    </button>
                </div>
            )}
        </section>
    );
}