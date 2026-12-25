import { useEffect, useState } from "react";

const API_URL = "http://localhost:8080";

function App() {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    // Récupération de l'utilisateur
    useEffect(() => {
        fetch(`${API_URL}/api/auth/me`, { credentials: "include" })
            .then((res) => (res.ok ? res.json() : null))
            .then((data) => setUser(data))
            .catch(() => setUser(null))
            .finally(() => setLoading(false));
    }, []);

    // Déconnexion
    const handleLogout = async () => {
        await fetch(`${API_URL}/api/auth/logout`, {
            method: "POST",
            credentials: "include",
        });
        setUser(null);
    };

    // Chargement
    if (loading) {
        return (
            <div className="min-h-screen bg-slate-900 text-white flex items-center justify-center">
                Chargement...
            </div>
        );
    }

    // Affichage, différent si connecté ou non
    return (
        <div className="min-h-screen bg-slate-900 text-white flex flex-col items-center justify-center gap-6">
            <h1 className="text-3xl font-bold">Playlist de la Promo</h1>

            {user ? (
                <div className="flex flex-col items-center gap-4 bg-slate-800 p-6 rounded-xl">
                    <p className="text-lg">
                        Connecté en tant que <span className="font-semibold text-indigo-400">{user.username}</span>
                    </p>
                    <span className="text-xs uppercase tracking-wider bg-slate-700 px-3 py-1 rounded-full">
            Rôle : {user.role}
          </span>
                    <button
                        onClick={handleLogout}
                        className="bg-red-600 hover:bg-red-500 px-5 py-2 rounded-lg font-medium transition cursor-pointer"
                    >
                        Se déconnecter
                    </button>
                </div>
            ) : (
                <a
                    href={`${API_URL}/oauth2/authorization/discord`}
                    className="bg-indigo-600 hover:bg-indigo-500 px-6 py-3 rounded-lg font-medium transition"
                >
                    Se connecter avec Discord
                </a>
            )}
        </div>
    );
}

export default App;