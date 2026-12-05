const { EmbedBuilder } = require('discord.js');

/** Best-effort DM to a user about a moderation action. Returns true if delivered. */
async function dmUser(user, { guildName, title, reason, color = 0xe74c3c, extra = null }) {
  try {
    const embed = new EmbedBuilder()
      .setColor(color)
      .setTitle(title)
      .setDescription(`**Server:** ${guildName}\n**Reason:** ${reason}${extra ? `\n${extra}` : ''}`)
      .setTimestamp();
    await user.send({ embeds: [embed] });
    return true;
  } catch {
    return false; // DMs closed
  }
}

module.exports = { dmUser };
