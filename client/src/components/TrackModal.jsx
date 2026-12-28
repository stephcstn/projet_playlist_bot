import { useEffect } from "react";

function formatDate(value) {
    if (!value) return "Non renseignée";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    const hasTime = value.includes("T") || value.includes(":");
    return date.toLocaleString("fr-FR", {
        dateStyle: "long",
        ...(hasTime ? { timeStyle: "short" } : {}),
    });
}
export function TrackModal({ track, onClose }) {
    useEffect(() => {
        if (!track) return;
        const handleKeyDown = (e) => {
            if (e.key === "Escape") {
                onClose();
            }
        };
        document.addEventListener("keydown", handleKeyDown);
        return () => document.removeEventListener("keydown", handleKeyDown);
    }, [track, onClose]);
    if (!track) return null;
    return (
        <div
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={onClose}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="track-modal-title"
                className="relative w-full max-w-md bg-slate-800 border border-slate-700 rounded-xl p-6 shadow-2xl space-y-5"
                onClick={(e) => e.stopPropagation()}
            >
                <button
                    type="button"
                    onClick={onClose}
                    aria-label="Fermer la fiche"
                    className="absolute top-4 right-4 text-slate-400 hover:text-white hover:bg-slate-700 rounded-md w-8 h-8 flex items-center justify-center transition cursor-pointer"
                >
                    ×
                </button>

                <div className="pr-8 space-y-1">
                    {track.inWeeklyPlaylist && (
                        <span className="inline-block mb-1 bg-emerald-600/20 text-emerald-300 border border-emerald-500/30 px-2.5 py-0.5 rounded-full text-xs font-medium">
                            Dans la playlist de la semaine
                        </span>
                    )}
                    <h3
                        id="track-modal-title"
                        className="text-xl font-bold text-white break-words"
                    >
                        {track.title}
                    </h3>
                    <p className="text-slate-400">{track.artist}</p>
                </div>

                <dl className="border-t border-slate-700 pt-4 space-y-3 text-sm">
                    <div className="flex items-center justify-between gap-4">
                        <dt className="text-slate-400">Proposé par</dt>
                        <dd className="text-slate-100 font-medium text-right">
                            {track.proposerUsername || "Inconnu"}
                        </dd>
                    </div>

                    <div className="flex items-center justify-between gap-4">
                        <dt className="text-slate-400">Votes</dt>
                        <dd>
                            <span className="bg-indigo-600/20 text-indigo-300 border border-indigo-500/30 px-3 py-1 rounded-full text-sm font-medium">
                                {track.votes} vote{track.votes > 1 ? "s" : ""}
                            </span>
                        </dd>
                    </div>

                    {track.week && (
                        <div className="flex items-center justify-between gap-4">
                            <dt className="text-slate-400">Semaine</dt>
                            <dd className="text-slate-100 font-medium text-right">
                                {track.week}
                            </dd>
                        </div>
                    )}

                    <div className="flex items-center justify-between gap-4">
                        <dt className="text-slate-400">Dernière mise à jour</dt>
                        <dd className="text-slate-100 font-medium text-right">
                            {formatDate(track.updatedAt)}
                        </dd>
                    </div>
                </dl>

                <div className="pt-2 flex justify-end">
                    <button
                        type="button"
                        onClick={onClose}
                        className="bg-slate-700 hover:bg-slate-600 text-white text-sm font-medium px-4 py-2 rounded-lg transition cursor-pointer"
                    >
                        Fermer
                    </button>
                </div>
            </div>
        </div>
    );
}