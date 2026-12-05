const { MessageFlags } = require('discord.js');

const EPHEMERAL = MessageFlags.Ephemeral;

/** Replies/edits/follows up depending on the interaction state. Never throws. */
async function safeReply(interaction, content) {
  try {
    if (interaction.deferred) return await interaction.editReply({ content });
    if (interaction.replied) return await interaction.followUp({ content, flags: EPHEMERAL });
    return await interaction.reply({ content, flags: EPHEMERAL });
  } catch (err) {
    console.error('[safeReply] Could not respond:', err.message);
  }
}

module.exports = { safeReply, EPHEMERAL };
