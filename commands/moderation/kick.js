const { SlashCommandBuilder, PermissionFlagsBits, InteractionContextType } = require('discord.js');
const { checkTarget } = require('../../utils/permissions');
const { logModAction } = require('../../utils/logger');
const { dmUser } = require('../../utils/dm');

module.exports = {
  userPermissions: [PermissionFlagsBits.KickMembers],
  botPermissions: [PermissionFlagsBits.KickMembers],
  data: new SlashCommandBuilder()
    .setName('kick')
    .setDescription('Kick a member from the server')
    .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers)
    .setContexts(InteractionContextType.Guild)
    .addUserOption((o) => o.setName('user').setDescription('The member to kick').setRequired(true))
    .addStringOption((o) => o.setName('reason').setDescription('Why are they being kicked?').setMaxLength(450)),

  async execute(interaction) {
    const user = interaction.options.getUser('user', true);
    const member = interaction.options.getMember('user');
    const reason = interaction.options.getString('reason') ?? 'No reason provided';

    await interaction.deferReply();

    if (!member) return interaction.editReply('❌ That user is not in this server.');
    const problem = checkTarget(interaction, user, member);
    if (problem) return interaction.editReply(`❌ ${problem}`);
    if (!member.kickable) return interaction.editReply("❌ I can't kick that member. Their top role is above or equal to mine.");

    const dmSent = await dmUser(user, {
      guildName: interaction.guild.name,
      title: '👢 You have been kicked',
      reason,
      color: 0xe67e22,
    });

    try {
      await member.kick(`[${interaction.user.tag}] ${reason}`.slice(0, 512));
    } catch (err) {
      console.error('[kick] failed:', err);
      return interaction.editReply(`❌ Discord rejected the kick: \`${err.message}\``);
    }

    const caseId = await logModAction(interaction.guild, { action: 'KICK', target: user, moderator: interaction.user, reason });
    return interaction.editReply(
      `👢 **${user.tag}** was kicked. (Case #${caseId})\n**Reason:** ${reason}${!dmSent ? '\n*Could not DM the user.*' : ''}`,
    );
  },
};
