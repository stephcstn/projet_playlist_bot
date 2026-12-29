import "dotenv/config";

const rawPrefix = (process.env.COMMAND_PREFIX ?? "promo").trim().toLowerCase();

if (rawPrefix && !/^[a-z0-9_-]{1,20}$/.test(rawPrefix)) {
    throw new Error(
        `COMMAND_PREFIX invalide ("${rawPrefix}"). Utilisez uniquement lettres minuscules, chiffres, "-" ou "_" (max 20 caractères).`
    );
}

export const config = {
    discordToken: process.env.DISCORD_TOKEN?.trim() || "",
    discordClientId: process.env.DISCORD_CLIENT_ID?.trim() || "",
    discordGuildId: process.env.DISCORD_GUILD_ID?.trim() || "",
    apiUrl: (process.env.API_URL || "http://localhost:8080").replace(/\/+$/, ""),
    botApiKey: process.env.BOT_API_KEY?.trim() || "",
    commandPrefix: rawPrefix,
};

/**
 * Construit le nom d'une commande slash avec le préfixe configuré.
 * Ex: commandName("playlist") -> "promo-playlist" (ou "playlist" si préfixe vide).
 */
export function buildCommandName(baseName, prefix = config.commandPrefix) {
    return prefix ? `${prefix}-${baseName}` : baseName;
}

/**
 * Vérifie que les variables d'environnement requises sont définies.
 */
export function assertRequiredEnv(keys) {
    const missing = keys.filter((key) => !process.env[key]?.trim());
    if (missing.length > 0) {
        throw new Error(
            `Variables d'environnement manquantes : ${missing.join(", ")}. Copiez .env.example en .env et remplissez-les.`
        );
    }
}
