const { SlashCommandBuilder, PermissionFlagsBits, InteractionContextType } = require('discord.js');
const { checkTarget } = require('../../utils/permissions');
const { logModAction } = require('../../utils/logger');
const { dmUser } = require('../../utils/dm');
const { parseDuration, formatDuration, MAX_TIMEOUT } = require('../../utils/time');

module.exports = {
  userPermissions: [PermissionFlagsBits.ModerateMembers],
  botPermissions: [PermissionFlagsBits.ModerateMembers],
  data: new SlashCommandBuilder()
    .setName('timeout')
    .setDescription('Temporarily mute a member (they cannot chat, react or join voice)')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .setContexts(InteractionContextType.Guild)
    .addUserOption((o) => o.setName('user').setDescription('The member to time out').setRequired(true))
    .addStringOption((o) =>
      o.setName('duration').setDescription('e.g. 30m, 2h, 1d, 1w (max 28d)').setRequired(true).setMaxLength(10),
    )
    .addStringOption((o) => o.setName('reason').setDescription('Why are they being timed out?').setMaxLength(450)),

  async execute(interaction) {
    const user = interaction.options.getUser('user', true);
    const member = interaction.options.getMember('user');
    const reason = interaction.options.getString('reason') ?? 'No reason provided';
    const duration = parseDuration(interaction.options.getString('duration', true));

    await interaction.deferReply();

    if (!duration || duration > MAX_TIMEOUT) {
      return interaction.editReply('❌ Invalid duration. Use a number plus `s`, `m`, `h`, `d` or `w` (e.g. `30m`, `2h`, `1d`). Maximum is 28 days.');
    }
    if (!member) return interaction.editReply('❌ That user is not in this server.');
    const problem = checkTarget(interaction, user, member);
    if (problem) return interaction.editReply(`❌ ${problem}`);
    if (!member.moderatable) {
      return interaction.editReply("❌ I can't time out that member (administrators and members with a role above mine are protected).");
    }

    try {
      await member.timeout(duration, `[${interaction.user.tag}] ${reason}`.slice(0, 512));
    } catch (err) {
      console.error('[timeout] failed:', err);
      return interaction.editReply(`❌ Discord rejected the timeout: \`${err.message}\``);
    }

    const dmSent = await dmUser(user, {
      guildName: interaction.guild.name,
      title: '⏳ You have been timed out',
      reason,
      color: 0xf1c40f,
      extra: `**Duration:** ${formatDuration(duration)}`,
    });
    const caseId = await logModAction(interaction.guild, {
      action: 'TIMEOUT', target: user, moderator: interaction.user, reason, durationMs: duration,
    });
    return interaction.editReply(
      `⏳ **${user.tag}** was timed out for **${formatDuration(duration)}**. (Case #${caseId})\n**Reason:** ${reason}${!dmSent ? '\n*Could not DM the user.*' : ''}`,
    );
  },
};
