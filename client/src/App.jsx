import { useState } from 'react'
import heroImg from './assets/hero.png'
import reactLogo from './assets/react.svg'
import viteLogo from './assets/vite.svg'

function App() {
  return (
      <div className="min-h-screen bg-slate-900 text-white flex flex-col items-center justify-center gap-6">
        <h1 className="text-3xl font-bold">Playlist de la Promo</h1>
        <a
            href="http://localhost:8080/oauth2/authorization/discord"
            className="bg-indigo-600 hover:bg-indigo-500 px-6 py-3 rounded-lg font-medium transition"
        >
          Se connecter avec Discord
        </a>
      </div>
  );
}

export default App;