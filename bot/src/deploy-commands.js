import { REST, Routes } from "discord.js";
import { assertRequiredEnv, config } from "./config.js";
import { buildCommands } from "./commands/index.js";

assertRequiredEnv(["DISCORD_TOKEN", "DISCORD_CLIENT_ID"]);

const commands = buildCommands();
const payload = commands.map((cmd) => cmd.data.toJSON());

const rest = new REST({ version: "10" }).setToken(config.discordToken);

try {
    const commandNames = payload.map((c) => `/${c.name}`).join(", ");
    console.log(`Enregistrement de ${payload.length} commande(s) : ${commandNames}...`);

    if (config.discordGuildId) {
        await rest.put(
            Routes.applicationGuildCommands(config.discordClientId, config.discordGuildId),
            { body: payload }
        );
        console.log(
            `Commandes enregistrées instantanément sur le serveur ${config.discordGuildId}.`
        );
    } else {
        await rest.put(Routes.applicationCommands(config.discordClientId), {
            body: payload,
        });
        console.log(
            "Commandes enregistrées globalement (propagation Discord jusqu'à 1h)."
        );
    }
} catch (error) {
    console.error("Erreur lors de l'enregistrement des commandes :", error);
    process.exit(1);
}
