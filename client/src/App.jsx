import { useEffect, useState } from "react";
import { Routes, Route, Link, Navigate } from "react-router-dom";
import { Navbar } from "./components/Navbar";
import { PlaylistPage } from "./pages/PlaylistPage";
import { AdminPage } from "./pages/AdminPage";

const API_URL = "http://localhost:8080";

function App() {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetch(`${API_URL}/api/auth/me`, { credentials: "include" })
            .then((res) => (res.ok ? res.json() : null))
            .then((data) => setUser(data))
            .catch(() => setUser(null))
            .finally(() => setLoading(false));
    }, []);

    const handleLogout = async () => {
        await fetch(`${API_URL}/api/auth/logout`, {
            method: "POST",
            credentials: "include",
        });
        setUser(null);
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-slate-900 text-white flex items-center justify-center">
                Chargement...
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-slate-900 text-white flex flex-col">
            <Navbar user={user} onLogout={handleLogout} />

            <main className="max-w-4xl mx-auto w-full px-4 py-12 flex-1">
                <Routes>
                    <Route
                        path="/"
                        element={
                            <section className="space-y-6">
                                <h1 className="text-3xl font-bold">
                                    Playlist collaborative de la promo
                                </h1>
                                <p className="text-slate-300 leading-relaxed max-w-2xl">
                                    Bienvenue sur l'application de la playlist commune pour les
                                    soirées et les séances de travail. Consultez les morceaux
                                    proposés, connectez-vous avec Discord pour proposer vos titres
                                    et voter, depuis le site ou via le bot Discord.
                                </p>
                                <div className="flex gap-4 pt-2">
                                    <Link
                                        to="/playlist"
                                        className="bg-indigo-600 hover:bg-indigo-500 px-5 py-2.5 rounded-lg font-medium transition"
                                    >
                                        Voir la playlist
                                    </Link>
                                </div>
                            </section>
                        }
                    />

                    <Route path="/playlist" element={<PlaylistPage />} />

                    <Route
                        path="/modifier"
                        element={
                            user ? (
                                <section>
                                    <h2 className="text-2xl font-bold mb-4">
                                        Proposer & gérer mes morceaux
                                    </h2>
                                    <p className="text-slate-400">Formulaire d'édition à venir...</p>
                                </section>
                            ) : (
                                <Navigate to="/" replace />
                            )
                        }
                    />

                    <Route
                        path="/admin"
                        element={
                            user?.role?.toLowerCase() === "admin" ? (
                                <AdminPage />
                            ) : user ? (
                                <section className="bg-slate-800 border border-slate-700 rounded-xl p-6 space-y-4">
                                    <h2 className="text-xl font-bold text-red-400">
                                        Accès refusé
                                    </h2>
                                    <p className="text-slate-300 text-sm">
                                        Cette section est réservée aux administrateurs.
                                    </p>
                                    <Link
                                        to="/playlist"
                                        className="inline-block bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium px-4 py-2 rounded-lg transition"
                                    >
                                        Retour à la playlist
                                    </Link>
                                </section>
                            ) : (
                                <Navigate to="/" replace />
                            )
                        }
                    />
                </Routes>
            </main>
        </div>
    );
}

export default App;