import { EmbedBuilder, SlashCommandBuilder } from "discord.js";
import { buildCommandName } from "../config.js";
import { fetchAllTracks } from "../api/playlistApi.js";
import {
    formatVotes,
    getWeeklyPlaylist,
    joinLinesWithinLimit,
} from "../utils/trackUtils.js";

export function createPlaylistCommand(prefix) {
    const name = buildCommandName("playlist", prefix);

    const data = new SlashCommandBuilder()
        .setName(name)
        .setDescription("Affiche la playlist fixée de la semaine")
        .addStringOption((option) =>
            option
                .setName("semaine")
                .setDescription("Filtrer par identifiant de semaine (ex: 2026-W52)")
                .setRequired(false)
        );

    async function execute(interaction) {
        await interaction.deferReply();

        const requestedWeek = interaction.options.getString("semaine");

        try {
            const allTracks = await fetchAllTracks();
            const { week, tracks } = getWeeklyPlaylist(allTracks, requestedWeek);

            if (tracks.length === 0) {
                const emptyMsg = requestedWeek
                    ? `Aucun morceau n'est fixé dans la playlist pour la semaine **${requestedWeek}**.`
                    : "Aucun morceau n'a encore été fixé dans la playlist de la semaine.";

                const emptyEmbed = new EmbedBuilder()
                    .setColor(0x6366f1)
                    .setTitle("🎵 Playlist de la semaine")
                    .setDescription(emptyMsg)
                    .setTimestamp();

                await interaction.editReply({ embeds: [emptyEmbed] });
                return;
            }

            const lines = tracks.map((track, idx) => {
                const title = track.title || "Titre inconnu";
                const artist = track.artist || "Artiste inconnu";
                const proposer = track.proposerUsername || "Inconnu";
                return `**${idx + 1}. ${title}** — ${artist}\n↳ Proposé par **${proposer}** · ${formatVotes(track.votes)}`;
            });

            const embed = new EmbedBuilder()
                .setColor(0x4f46e5)
                .setTitle(
                    week
                        ? `🎵 Playlist de la semaine (${week})`
                        : "🎵 Playlist de la semaine"
                )
                .setDescription(joinLinesWithinLimit(lines))
                .setFooter({
                    text: `${tracks.length} morceau${tracks.length > 1 ? "x" : ""} dans la playlist`,
                })
                .setTimestamp();

            await interaction.editReply({ embeds: [embed] });
        } catch (error) {
            console.error(`[/${name}] Erreur :`, error);
            await interaction.editReply({
                content:
                    "❌ Impossible de récupérer la playlist pour le moment. Vérifiez que le serveur backend est bien démarré.",
            });
        }
    }

    return { data, execute };
}
