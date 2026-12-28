import { EmbedBuilder, SlashCommandBuilder } from "discord.js";
import { buildCommandName } from "../config.js";
import { fetchAllTracks } from "../api/playlistApi.js";
import {
    formatRank,
    formatVotes,
    getTopTracks,
    joinLinesWithinLimit,
} from "../utils/trackUtils.js";

const DEFAULT_LIMIT = 10;

export function createTopCommand(prefix) {
    const name = buildCommandName("top", prefix);

    const data = new SlashCommandBuilder()
        .setName(name)
        .setDescription("Affiche le classement des morceaux les plus votés")
        .addIntegerOption((option) =>
            option
                .setName("limite")
                .setDescription("Nombre de morceaux à afficher (1 à 25, défaut : 10)")
                .setMinValue(1)
                .setMaxValue(25)
                .setRequired(false)
        )
        .addStringOption((option) =>
            option
                .setName("semaine")
                .setDescription("Filtrer le classement sur une semaine précise")
                .setRequired(false)
        );

    async function execute(interaction) {
        await interaction.deferReply();

        const limit = interaction.options.getInteger("limite") ?? DEFAULT_LIMIT;
        const requestedWeek = interaction.options.getString("semaine");

        try {
            const allTracks = await fetchAllTracks();
            const topTracks = getTopTracks(allTracks, {
                limit,
                week: requestedWeek,
            });

            if (topTracks.length === 0) {
                const emptyMsg = requestedWeek
                    ? `Aucun morceau trouvé pour la semaine **${requestedWeek}**.`
                    : "Aucun morceau n'a encore été proposé.";

                const emptyEmbed = new EmbedBuilder()
                    .setColor(0xf59e0b)
                    .setTitle("🏆 Top des morceaux")
                    .setDescription(emptyMsg)
                    .setTimestamp();

                await interaction.editReply({ embeds: [emptyEmbed] });
                return;
            }

            const lines = topTracks.map((track, idx) => {
                const rank = formatRank(idx);
                const title = track.title || "Titre inconnu";
                const artist = track.artist || "Artiste inconnu";
                const proposer = track.proposerUsername || "Inconnu";
                const badge = track.inWeeklyPlaylist ? " · 📌 Playlist" : "";
                return `${rank} **${title}** — ${artist}\n↳ 👍 **${formatVotes(track.votes)}** · Proposé par **${proposer}**${badge}`;
            });

            const titleBase = `🏆 Top ${topTracks.length} des morceaux les plus votés`;
            const embed = new EmbedBuilder()
                .setColor(0xf59e0b)
                .setTitle(requestedWeek ? `${titleBase} (${requestedWeek})` : titleBase)
                .setDescription(joinLinesWithinLimit(lines))
                .setFooter({
                    text: `${allTracks.length} morceau${allTracks.length > 1 ? "x" : ""} au total`,
                })
                .setTimestamp();

            await interaction.editReply({ embeds: [embed] });
        } catch (error) {
            console.error(`[/${name}] Erreur :`, error);
            await interaction.editReply({
                content:
                    "❌ Impossible de récupérer le classement pour le moment. Vérifiez que le serveur backend est bien démarré.",
            });
        }
    }

    return { data, execute };
}
