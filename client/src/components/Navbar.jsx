import { Link, NavLink } from "react-router-dom";

const API_URL = "http://localhost:8080";

export function Navbar({ user, onLogout }) {
    const isAdmin = user?.role?.toLowerCase() === "admin";

    const linkClass = ({ isActive }) =>
        `px-3 py-1.5 rounded-md text-sm font-medium transition ${
            isActive
                ? "bg-slate-700 text-white"
                : "text-slate-300 hover:text-white hover:bg-slate-800"
        }`;

    return (
        <nav className="bg-slate-950 border-b border-slate-800">
            <div className="max-w-4xl mx-auto px-4 h-16 flex items-center justify-between">
                <Link to="/" className="text-lg font-bold text-white">
                    Playlist Promo
                </Link>

                <div className="flex items-center gap-3">
                    <NavLink to="/playlist" className={linkClass}>
                        Playlist
                    </NavLink>

                    {user && (
                        <NavLink to="/modifier" className={linkClass}>
                            Modifier
                        </NavLink>
                    )}

                    {isAdmin && (
                        <NavLink to="/admin" className={linkClass}>
                            Admin
                        </NavLink>
                    )}

                    {user ? (
                        <div className="flex items-center gap-3 ml-2 pl-3 border-l border-slate-700">
              <span className="text-sm text-indigo-400 font-medium flex items-center gap-2">
                {user.username}
                {isAdmin && (
                    <span className="bg-amber-500/20 text-amber-300 border border-amber-500/30 px-2 py-0.5 rounded-full text-xs font-semibold">
                        Admin
                    </span>
                )}
              </span>
                            <button
                                onClick={onLogout}
                                className="bg-red-600 hover:bg-red-500 text-white text-sm px-3 py-1.5 rounded-md transition cursor-pointer"
                            >
                                Déconnexion
                            </button>
                        </div>
                    ) : (
                        <a
                            href={`${API_URL}/oauth2/authorization/discord`}
                            className="bg-indigo-600 hover:bg-indigo-500 text-white text-sm px-4 py-1.5 rounded-md font-medium transition"
                        >
                            Connexion
                        </a>
                    )}
                </div>
            </div>
        </nav>
    );
}