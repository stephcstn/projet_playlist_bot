import { Client, Collection, Events, GatewayIntentBits, MessageFlags } from "discord.js";
import { assertRequiredEnv, config } from "./config.js";
import { buildCommands } from "./commands/index.js";

assertRequiredEnv(["DISCORD_TOKEN"]);

const client = new Client({
    intents: [GatewayIntentBits.Guilds],
});

client.commands = new Collection();
for (const command of buildCommands()) {
    client.commands.set(command.data.name, command);
}

client.once(Events.ClientReady, (readyClient) => {
    const names = [...client.commands.keys()].map((n) => `/${n}`).join(", ");
    console.log(`Bot connecté en tant que ${readyClient.user.tag}`);
    console.log(`API backend : ${config.apiUrl}`);
    console.log(`Commandes chargées : ${names}`);
});

client.on(Events.InteractionCreate, async (interaction) => {
    if (!interaction.isChatInputCommand()) return;

    const command = client.commands.get(interaction.commandName);
    if (!command) {
        console.warn(`Commande inconnue reçue : /${interaction.commandName}`);
        return;
    }

    try {
        await command.execute(interaction);
    } catch (error) {
        console.error(`Erreur non gérée sur /${interaction.commandName} :`, error);
        const replyPayload = {
            content: "❌ Une erreur inattendue est survenue lors de l'exécution de la commande.",
            flags: MessageFlags.Ephemeral,
        };
        if (interaction.replied || interaction.deferred) {
            await interaction.followUp(replyPayload).catch(() => {});
        } else {
            await interaction.reply(replyPayload).catch(() => {});
        }
    }
});

client.login(config.discordToken);
