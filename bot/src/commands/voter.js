import { EmbedBuilder, MessageFlags, SlashCommandBuilder } from "discord.js";
import { buildCommandName } from "../config.js";
import { submitVote } from "../api/playlistApi.js";
import { formatVotes, joinLinesWithinLimit } from "../utils/trackUtils.js";

export function createVoterCommand(prefix) {
    const name = buildCommandName("voter", prefix);

    const data = new SlashCommandBuilder()
        .setName(name)
        .setDescription("Voter pour un morceau (ID ou titre)")
        .addStringOption((option) =>
            option
                .setName("morceau")
                .setDescription("ID ou titre du morceau")
                .setRequired(true)
                .setMaxLength(150)
        );

    async function execute(interaction) {
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        const query = interaction.options.getString("morceau", true).trim();
        const apiKey = process.env.BOT_API_KEY?.trim();

        if (!query) {
            await interaction.editReply({
                content: "Indique l'ID ou le titre du morceau.",
            });
            return;
        }

        if (!apiKey) {
            await interaction.editReply({
                content:
                    "Configuration manquante : `BOT_API_KEY` n'est pas définie dans `bot/.env`.",
            });
            return;
        }

        try {
            const { ok, status, payload } = await submitVote({
                discordId: interaction.user.id,
                query,
                apiKey,
            });

            if (!ok) {
                if (
                    payload?.code === "AMBIGUOUS_TRACK" &&
                    Array.isArray(payload.candidates) &&
                    payload.candidates.length > 0
                ) {
                    const maxShown = 10;
                    const lines = payload.candidates
                        .slice(0, maxShown)
                        .map((t) => {
                            const title = t.title || "Titre inconnu";
                            const artist = t.artist || "Artiste inconnu";
                            const proposer = t.proposerUsername || "Inconnu";
                            return `**${title}** — ${artist} (${proposer})\nID : \`${t.id}\``;
                        });

                    if (payload.candidates.length > maxShown) {
                        lines.push(
                            `… et ${payload.candidates.length - maxShown} autre(s) résultat(s).`
                        );
                    }

                    const ambiguousEmbed = new EmbedBuilder()
                        .setColor(0xf59e0b)
                        .setTitle("Plusieurs morceaux correspondent")
                        .setDescription(
                            `Relance \`/${name}\` en copiant l'ID exact :\n\n${joinLinesWithinLimit(lines, 3700)}`
                        )
                        .setTimestamp();

                    await interaction.editReply({ embeds: [ambiguousEmbed] });
                    return;
                }

                await interaction.editReply({
                    content: formatApiError(status, payload),
                });
                return;
            }

            if (!payload?.track) {
                await interaction.editReply({
                    content:
                        "Réponse invalide du serveur : le morceau voté est absent.",
                });
                return;
            }

            const { track } = payload;
            const embed = new EmbedBuilder()
                .setColor(0x10b981)
                .setTitle("Vote enregistré")
                .setDescription(
                    `**${track.title}** — ${track.artist}\nProposé par **${track.proposerUsername || "Inconnu"}**`
                )
                .setFooter({
                    text: `Total : ${formatVotes(track.votes)} · Semaine ${track.week}`,
                })
                .setTimestamp();

            await interaction.editReply({ embeds: [embed] });
        } catch (error) {
            console.error(`[/${name}] Erreur :`, error);
            await interaction.editReply({
                content:
                    "Impossible d'enregistrer le vote pour le moment. Vérifiez que le serveur backend est bien démarré.",
            });
        }
    }

    return { data, execute };
}

function formatApiError(status, payload) {
    if (payload?.message) {
        return payload.message;
    }

    switch (status) {
        case 401:
            return "Authentification du bot refusée par le serveur (vérifiez `BOT_API_KEY`).";
        case 403:
            return "Action refusée (compte non lié, session expirée ou auto-vote interdit).";
        case 404:
            return "Aucun morceau trouvé pour cette recherche.";
        case 409:
            return "Tu as déjà voté pour ce morceau ou plusieurs résultats correspondent.";
        default:
            return `Erreur du serveur (HTTP ${status}). Réessayez plus tard.`;
    }
}