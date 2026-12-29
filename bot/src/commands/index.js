import { config } from "../config.js";
import { createPlaylistCommand } from "./playlist.js";
import { createTopCommand } from "./top.js";
import { createProposerCommand } from "./proposer.js";
import { createVoterCommand } from "./voter.js";

/**
 * Construit la liste des commandes slash du bot avec le préfixe configuré.
 */
export function buildCommands(prefix = config.commandPrefix) {
    return [
        createPlaylistCommand(prefix),
        createTopCommand(prefix),
        createProposerCommand(prefix),
        createVoterCommand(prefix),
    ];
}
