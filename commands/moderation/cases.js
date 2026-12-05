const { SlashCommandBuilder, PermissionFlagsBits, InteractionContextType, EmbedBuilder, MessageFlags } = require('discord.js');
const db = require('../../database');
const { formatDuration } = require('../../utils/time');

module.exports = {
  userPermissions: [PermissionFlagsBits.ModerateMembers],
  data: new SlashCommandBuilder()
    .setName('cases')
    .setDescription("View a user's moderation history")
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .setContexts(InteractionContextType.Guild)
    .addUserOption((o) => o.setName('user').setDescription('The user to look up').setRequired(true)),

  async execute(interaction) {
    const user = interaction.options.getUser('user', true);
    const all = db.guild(interaction.guildId).cases.filter((c) => c.userId === user.id);
    if (!all.length) return interaction.reply({ content: `✅ **${user.tag}** has a clean record.`, flags: MessageFlags.Ephemeral });

    const lines = all.slice(-10).reverse().map((c) => {
      const reason = c.reason.length > 90 ? `${c.reason.slice(0, 89)}…` : c.reason;
      const dur = c.durationMs ? ` (${formatDuration(c.durationMs)})` : '';
      return `**#${c.caseId}** \`${c.action}\`${dur} <t:${Math.floor(c.timestamp / 1000)}:R> by <@${c.moderatorId}>\n> ${reason}`;
    });
    const embed = new EmbedBuilder()
      .setColor(0xe67e22)
      .setTitle(`Moderation history: ${user.tag}`)
      .setThumbnail(user.displayAvatarURL())
      .setDescription(lines.join('\n'))
      .setFooter({ text: `Showing ${Math.min(10, all.length)} of ${all.length} case(s)` });
    return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
  },
};
