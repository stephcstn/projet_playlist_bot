import { useEffect, useState } from "react";
import { TrackModal } from "../components/TrackModal";

const API_URL = "http://localhost:8080";

export function PlaylistPage() {
    const [tracks, setTracks] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [artistFilter, setArtistFilter] = useState("");
    const [proposerFilter, setProposerFilter] = useState("");
    const [selectedTrack, setSelectedTrack] = useState(null);

    useEffect(() => {
        fetch(`${API_URL}/api/tracks`, { credentials: "include" })
            .then((res) => {
                if (!res.ok) throw new Error("Impossible de charger la playlist");
                return res.json();
            })
            .then((data) => setTracks(data))
            .catch((err) => setError(err.message))
            .finally(() => setLoading(false));
    }, []);

    const filteredTracks = tracks.filter((t) => {
        const matchArtist = t.artist.toLowerCase().includes(artistFilter.toLowerCase());
        const matchProposer = t.proposerUsername.toLowerCase().includes(proposerFilter.toLowerCase());
        return matchArtist && matchProposer;
    });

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

            {/* Liste des morceaux */}
            {filteredTracks.length === 0 ? (
                <p className="text-slate-400">Aucun morceau trouvé.</p>
            ) : (
                <ul className="space-y-3">
                    {filteredTracks.map((track) => (
                        <li key={track.id}>
                            <button
                                type="button"
                                onClick={() => setSelectedTrack(track)}
                                className="w-full text-left bg-slate-800 border border-slate-700 hover:border-indigo-500/60 hover:bg-slate-700/60 rounded-lg p-4 flex items-center justify-between gap-4 transition cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            >
                                <div>
                                    <p className="font-semibold text-white">{track.title}</p>
                                    <p className="text-sm text-slate-400">
                                        {track.artist} · proposé par{" "}
                                        <span className="text-slate-300">{track.proposerUsername}</span>
                                    </p>
                                </div>

                                <span className="bg-indigo-600/20 text-indigo-300 border border-indigo-500/30 px-3 py-1 rounded-full text-sm font-medium shrink-0">
                                    {track.votes} vote{track.votes > 1 ? "s" : ""}
                                </span>
                            </button>
                        </li>
                    ))}
                </ul>
            )}

            <TrackModal
                track={selectedTrack}
                onClose={() => setSelectedTrack(null)}
            />
        </section>
    );
}