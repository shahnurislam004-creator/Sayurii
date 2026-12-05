const { SlashCommandBuilder, PermissionFlagsBits, InteractionContextType } = require('discord.js');
const { checkTarget } = require('../../utils/permissions');
const { logModAction } = require('../../utils/logger');
const { dmUser } = require('../../utils/dm');

module.exports = {
  userPermissions: [PermissionFlagsBits.BanMembers],
  botPermissions: [PermissionFlagsBits.BanMembers],
  data: new SlashCommandBuilder()
    .setName('ban')
    .setDescription('Ban a user from the server')
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
    .setContexts(InteractionContextType.Guild)
    .addUserOption((o) => o.setName('user').setDescription('The user to ban').setRequired(true))
    .addStringOption((o) => o.setName('reason').setDescription('Why are they being banned?').setMaxLength(450))
    .addIntegerOption((o) =>
      o.setName('delete_days').setDescription('Days of their messages to delete (0-7)').setMinValue(0).setMaxValue(7),
    ),

  async execute(interaction) {
    const user = interaction.options.getUser('user', true);
    const member = interaction.options.getMember('user');
    const reason = interaction.options.getString('reason') ?? 'No reason provided';
    const deleteDays = interaction.options.getInteger('delete_days') ?? 0;

    await interaction.deferReply();

    const problem = checkTarget(interaction, user, member);
    if (problem) return interaction.editReply(`❌ ${problem}`);
    if (member && !member.bannable) return interaction.editReply("❌ I can't ban that member. Their top role is above or equal to mine.");
    if (await interaction.guild.bans.fetch(user.id).catch(() => null)) return interaction.editReply('❌ That user is already banned.');

    // DM first: once banned, the user may no longer be reachable.
    const dmSent = member
      ? await dmUser(user, { guildName: interaction.guild.name, title: '🔨 You have been banned', reason })
      : false;

    try {
      await interaction.guild.members.ban(user, {
        reason: `[${interaction.user.tag}] ${reason}`.slice(0, 512),
        deleteMessageSeconds: deleteDays * 86_400,
      });
    } catch (err) {
      console.error('[ban] failed:', err);
      return interaction.editReply(`❌ Discord rejected the ban: \`${err.message}\``);
    }

    const caseId = await logModAction(interaction.guild, { action: 'BAN', target: user, moderator: interaction.user, reason });
    return interaction.editReply(
      `🔨 **${user.tag}** was banned. (Case #${caseId})\n**Reason:** ${reason}${member && !dmSent ? '\n*Could not DM the user.*' : ''}`,
    );
  },
};
