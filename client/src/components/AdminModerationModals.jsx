import { useEffect, useState } from "react";

export function EditTrackModal({ track, saving, error, onSave, onClose }) {
    const [title, setTitle] = useState(track.title || "");
    const [artist, setArtist] = useState(track.artist || "");
    const [week, setWeek] = useState(track.week || "");
    const [inWeeklyPlaylist, setInWeeklyPlaylist] = useState(Boolean(track.inWeeklyPlaylist));

    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === "Escape" && !saving) onClose();
        };
        document.addEventListener("keydown", handleKeyDown);
        return () => document.removeEventListener("keydown", handleKeyDown);
    }, [saving, onClose]);

    const handleSubmit = (e) => {
        e.preventDefault();
        onSave({
            title: title.trim(),
            artist: artist.trim(),
            week: week.trim(),
            inWeeklyPlaylist,
        });
    };

    return (
        <div
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => !saving && onClose()}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="edit-track-modal-title"
                className="relative w-full max-w-md bg-slate-800 border border-slate-700 rounded-xl p-6 shadow-2xl space-y-5"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-start justify-between gap-4">
                    <div>
                        <h3 id="edit-track-modal-title" className="text-xl font-bold text-white">
                            Modifier le morceau
                        </h3>
                        <p className="text-xs text-slate-400 mt-1">
                            Proposé par {track.proposerUsername || "Inconnu"}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={saving}
                        aria-label="Fermer"
                        className="text-slate-400 hover:text-white hover:bg-slate-700 rounded-md w-8 h-8 flex items-center justify-center transition cursor-pointer disabled:opacity-50"
                    >
                        ×
                    </button>
                </div>

                {error && (
                    <div className="bg-red-500/10 border border-red-500/30 text-red-300 text-sm rounded-lg px-3 py-2">
                        {error}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="space-y-1.5">
                        <label htmlFor="edit-track-title" className="block text-sm font-medium text-slate-300">
                            Titre
                        </label>
                        <input
                            id="edit-track-title"
                            type="text"
                            required
                            maxLength={150}
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            className="w-full bg-slate-900 border border-slate-700 focus:border-indigo-500 focus:outline-none rounded-lg px-3 py-2 text-sm text-white"
                        />
                    </div>

                    <div className="space-y-1.5">
                        <label htmlFor="edit-track-artist" className="block text-sm font-medium text-slate-300">
                            Artiste
                        </label>
                        <input
                            id="edit-track-artist"
                            type="text"
                            required
                            maxLength={150}
                            value={artist}
                            onChange={(e) => setArtist(e.target.value)}
                            className="w-full bg-slate-900 border border-slate-700 focus:border-indigo-500 focus:outline-none rounded-lg px-3 py-2 text-sm text-white"
                        />
                    </div>

                    <div className="space-y-1.5">
                        <label htmlFor="edit-track-week" className="block text-sm font-medium text-slate-300">
                            Semaine
                        </label>
                        <input
                            id="edit-track-week"
                            type="text"
                            placeholder="ex: 2026-W52"
                            value={week}
                            onChange={(e) => setWeek(e.target.value)}
                            className="w-full bg-slate-900 border border-slate-700 focus:border-indigo-500 focus:outline-none rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500"
                        />
                    </div>

                    <label className="flex items-center gap-2.5 text-sm text-slate-200 cursor-pointer select-none pt-1">
                        <input
                            type="checkbox"
                            checked={inWeeklyPlaylist}
                            onChange={(e) => setInWeeklyPlaylist(e.target.checked)}
                            className="w-4 h-4 rounded border-slate-600 bg-slate-900 text-indigo-600 focus:ring-indigo-500"
                        />
                        Fixé dans la playlist de la semaine
                    </label>

                    <div className="pt-2 flex justify-end gap-3">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={saving}
                            className="bg-slate-700 hover:bg-slate-600 text-white text-sm font-medium px-4 py-2 rounded-lg transition cursor-pointer disabled:opacity-50"
                        >
                            Annuler
                        </button>
                        <button
                            type="submit"
                            disabled={saving || !title.trim() || !artist.trim()}
                            className="bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium px-4 py-2 rounded-lg transition cursor-pointer disabled:opacity-50"
                        >
                            {saving ? "Enregistrement..." : "Enregistrer"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

export function EditVoteModal({ vote, tracks, saving, error, onSave, onClose }) {
    const [trackId, setTrackId] = useState(vote.trackId || "");
    const [voterUsername, setVoterUsername] = useState(vote.voterUsername || "");
    const [week, setWeek] = useState(vote.week || "");

    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === "Escape" && !saving) onClose();
        };
        document.addEventListener("keydown", handleKeyDown);
        return () => document.removeEventListener("keydown", handleKeyDown);
    }, [saving, onClose]);

    const handleSubmit = (e) => {
        e.preventDefault();
        onSave({
            trackId,
            voterUsername: voterUsername.trim(),
            week: week.trim(),
        });
    };

    return (
        <div
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => !saving && onClose()}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="edit-vote-modal-title"
                className="relative w-full max-w-md bg-slate-800 border border-slate-700 rounded-xl p-6 shadow-2xl space-y-5"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-start justify-between gap-4">
                    <div>
                        <h3 id="edit-vote-modal-title" className="text-xl font-bold text-white">
                            Modifier le vote
                        </h3>
                        <p className="text-xs text-slate-400 mt-1">
                            Discord ID : {vote.voterDiscordId || "Inconnu"}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={saving}
                        aria-label="Fermer"
                        className="text-slate-400 hover:text-white hover:bg-slate-700 rounded-md w-8 h-8 flex items-center justify-center transition cursor-pointer disabled:opacity-50"
                    >
                        ×
                    </button>
                </div>

                {error && (
                    <div className="bg-red-500/10 border border-red-500/30 text-red-300 text-sm rounded-lg px-3 py-2">
                        {error}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="space-y-1.5">
                        <label htmlFor="edit-vote-track" className="block text-sm font-medium text-slate-300">
                            Morceau voté
                        </label>
                        <select
                            id="edit-vote-track"
                            required
                            value={trackId}
                            onChange={(e) => {
                                const nextId = e.target.value;
                                setTrackId(nextId);
                                const selected = tracks.find((t) => t.id === nextId);
                                if (selected?.week) setWeek(selected.week);
                            }}
                            className="w-full bg-slate-900 border border-slate-700 focus:border-indigo-500 focus:outline-none rounded-lg px-3 py-2 text-sm text-white"
                        >
                            {!tracks.some((t) => t.id === trackId) && (
                                <option value={trackId}>
                                    {vote.trackTitle || "(Morceau introuvable)"}
                                </option>
                            )}
                            {tracks.map((track) => (
                                <option key={track.id} value={track.id}>
                                    {track.title} — {track.artist} ({track.week || "sans semaine"})
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="space-y-1.5">
                        <label htmlFor="edit-vote-username" className="block text-sm font-medium text-slate-300">
                            Pseudo du votant
                        </label>
                        <input
                            id="edit-vote-username"
                            type="text"
                            value={voterUsername}
                            onChange={(e) => setVoterUsername(e.target.value)}
                            className="w-full bg-slate-900 border border-slate-700 focus:border-indigo-500 focus:outline-none rounded-lg px-3 py-2 text-sm text-white"
                        />
                    </div>

                    <div className="space-y-1.5">
                        <label htmlFor="edit-vote-week" className="block text-sm font-medium text-slate-300">
                            Semaine
                        </label>
                        <input
                            id="edit-vote-week"
                            type="text"
                            placeholder="ex: 2026-W52"
                            value={week}
                            onChange={(e) => setWeek(e.target.value)}
                            className="w-full bg-slate-900 border border-slate-700 focus:border-indigo-500 focus:outline-none rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500"
                        />
                    </div>

                    <div className="pt-2 flex justify-end gap-3">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={saving}
                            className="bg-slate-700 hover:bg-slate-600 text-white text-sm font-medium px-4 py-2 rounded-lg transition cursor-pointer disabled:opacity-50"
                        >
                            Annuler
                        </button>
                        <button
                            type="submit"
                            disabled={saving || !trackId}
                            className="bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium px-4 py-2 rounded-lg transition cursor-pointer disabled:opacity-50"
                        >
                            {saving ? "Enregistrement..." : "Enregistrer"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

export function ConfirmDeleteModal({ title, description, deleting, onConfirm, onClose }) {
    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === "Escape" && !deleting) onClose();
        };
        document.addEventListener("keydown", handleKeyDown);
        return () => document.removeEventListener("keydown", handleKeyDown);
    }, [deleting, onClose]);

    return (
        <div
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => !deleting && onClose()}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="confirm-delete-title"
                className="relative w-full max-w-md bg-slate-800 border border-slate-700 rounded-xl p-6 shadow-2xl space-y-5"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="space-y-2">
                    <h3 id="confirm-delete-title" className="text-lg font-bold text-white">
                        {title}
                    </h3>
                    <p className="text-sm text-slate-300 leading-relaxed">{description}</p>
                </div>

                <div className="flex justify-end gap-3 pt-1">
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={deleting}
                        className="bg-slate-700 hover:bg-slate-600 text-white text-sm font-medium px-4 py-2 rounded-lg transition cursor-pointer disabled:opacity-50"
                    >
                        Annuler
                    </button>
                    <button
                        type="button"
                        onClick={onConfirm}
                        disabled={deleting}
                        className="bg-red-600 hover:bg-red-500 text-white text-sm font-medium px-4 py-2 rounded-lg transition cursor-pointer disabled:opacity-50"
                    >
                        {deleting ? "Suppression..." : "Supprimer"}
                    </button>
                </div>
            </div>
        </div>
    );
}
