const { SlashCommandBuilder, PermissionFlagsBits, InteractionContextType } = require('discord.js');
const { logModAction } = require('../../utils/logger');

module.exports = {
  userPermissions: [PermissionFlagsBits.BanMembers],
  botPermissions: [PermissionFlagsBits.BanMembers],
  data: new SlashCommandBuilder()
    .setName('unban')
    .setDescription('Remove a ban')
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
    .setContexts(InteractionContextType.Guild)
    .addUserOption((o) => o.setName('user').setDescription('The banned user (search by name or paste their ID)').setRequired(true))
    .addStringOption((o) => o.setName('reason').setDescription('Reason for the unban').setMaxLength(450)),

  async execute(interaction) {
    const user = interaction.options.getUser('user', true);
    const reason = interaction.options.getString('reason') ?? 'No reason provided';
    await interaction.deferReply();

    if (!(await interaction.guild.bans.fetch(user.id).catch(() => null))) {
      return interaction.editReply('❌ That user is not banned.');
    }
    try {
      await interaction.guild.members.unban(user, `[${interaction.user.tag}] ${reason}`.slice(0, 512));
    } catch (err) {
      console.error('[unban] failed:', err);
      return interaction.editReply(`❌ Discord rejected the unban: \`${err.message}\``);
    }
    const caseId = await logModAction(interaction.guild, { action: 'UNBAN', target: user, moderator: interaction.user, reason });
    return interaction.editReply(`✅ **${user.tag}** was unbanned. (Case #${caseId})`);
  },
};
