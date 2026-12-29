import { EmbedBuilder, MessageFlags, SlashCommandBuilder } from "discord.js";
import { buildCommandName, config } from "../config.js";

export function createProposerCommand(prefix) {
    const name = buildCommandName("proposer", prefix);

    const data = new SlashCommandBuilder()
        .setName(name)
        .setDescription("Proposer un morceau pour la playlist de la semaine")
        .addStringOption((option) =>
            option
                .setName("titre")
                .setDescription("Titre du morceau")
                .setRequired(true)
                .setMaxLength(150)
        )
        .addStringOption((option) =>
            option
                .setName("artiste")
                .setDescription("Nom de l'artiste")
                .setRequired(true)
                .setMaxLength(150)
        );

    async function execute(interaction) {
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        const title = interaction.options.getString("titre", true).trim();
        const artist = interaction.options.getString("artiste", true).trim();
        const apiKey = process.env.BOT_API_KEY?.trim();

        if (!title || !artist) {
            await interaction.editReply({
                content: "Le titre et l'artiste ne peuvent pas être vides.",
            });
            return;
        }

        if (!apiKey) {
            await interaction.editReply({
                content: "Configuration manquante : `BOT_API_KEY` n'est pas définie dans `bot/.env`.",
            });
            return;
        }

        const url = `${config.apiUrl}/api/bot/tracks`;

        try {
            const response = await fetch(url, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Accept: "application/json",
                    "X-Bot-Api-Key": apiKey,
                },
                body: JSON.stringify({
                    discordId: interaction.user.id,
                    title,
                    artist,
                }),
                signal: AbortSignal.timeout(15_000),
            });

            const payload = await response.json().catch(() => null);

            if (!response.ok) {
                await interaction.editReply({
                    content: formatApiError(response.status, payload),
                });
                return;
            }

            if (!payload?.track) {
                await interaction.editReply({
                    content: "Réponse invalide du serveur : le morceau créé est absent.",
                });
                return;
            }

            const { track, usedThisWeek, weeklyQuota } = payload;
            const embed = new EmbedBuilder()
                .setColor(0x10b981)
                .setTitle("Morceau proposé")
                .setDescription(`**${track.title}** — ${track.artist}`)
                .setFooter({
                    text: `Semaine ${track.week} · Quota : ${usedThisWeek}/${weeklyQuota}`,
                })
                .setTimestamp();

            await interaction.editReply({ embeds: [embed] });
        } catch (error) {
            console.error(`[/${name}] Erreur :`, error);
            await interaction.editReply({
                content:
                    "Impossible de proposer le morceau pour le moment. Vérifiez que le serveur backend est bien démarré.",
            });
        }
    }

    return { data, execute };
}

function formatApiError(status, payload) {
    if (payload?.message) {
        return `${payload.message}`;
    }

    switch (status) {
        case 401:
            return "Authentification du bot refusée par le serveur (vérifiez `BOT_API_KEY`).";
        case 403:
            return "Compte non lié ou session expirée. Connectez-vous sur le site avec Discord.";
        case 429:
            return "Vous avez atteint votre quota de propositions pour cette semaine.";
        default:
            return `Erreur du serveur (HTTP ${status}). Réessayez plus tard.`;
    }
}