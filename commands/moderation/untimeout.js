const { SlashCommandBuilder, PermissionFlagsBits, InteractionContextType } = require('discord.js');
const { logModAction } = require('../../utils/logger');

module.exports = {
  userPermissions: [PermissionFlagsBits.ModerateMembers],
  botPermissions: [PermissionFlagsBits.ModerateMembers],
  data: new SlashCommandBuilder()
    .setName('untimeout')
    .setDescription('Remove a timeout from a member')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .setContexts(InteractionContextType.Guild)
    .addUserOption((o) => o.setName('user').setDescription('The member').setRequired(true))
    .addStringOption((o) => o.setName('reason').setDescription('Reason').setMaxLength(450)),

  async execute(interaction) {
    const user = interaction.options.getUser('user', true);
    const member = interaction.options.getMember('user');
    const reason = interaction.options.getString('reason') ?? 'No reason provided';

    await interaction.deferReply();
    if (!member) return interaction.editReply('❌ That user is not in this server.');
    if (!member.isCommunicationDisabled()) return interaction.editReply('❌ That member is not timed out.');
    if (!member.moderatable) return interaction.editReply("❌ I can't modify that member.");

    try {
      await member.timeout(null, `[${interaction.user.tag}] ${reason}`.slice(0, 512));
    } catch (err) {
      console.error('[untimeout] failed:', err);
      return interaction.editReply(`❌ Discord rejected that: \`${err.message}\``);
    }
    const caseId = await logModAction(interaction.guild, { action: 'UNTIMEOUT', target: user, moderator: interaction.user, reason });
    return interaction.editReply(`🔓 Timeout removed from **${user.tag}**. (Case #${caseId})`);
  },
};
