const { SlashCommandBuilder, InteractionContextType, EmbedBuilder, MessageFlags } = require('discord.js');
const db = require('../../database');
const { toggleSelfRole } = require('../../utils/roles');

const EPHEMERAL = MessageFlags.Ephemeral;

module.exports = {
  cooldown: 3,
  data: new SlashCommandBuilder()
    .setName('role')
    .setDescription('Add or remove self-assignable roles')
    .setContexts(InteractionContextType.Guild)
    .addSubcommand((s) =>
      s.setName('toggle').setDescription('Add or remove a self-assignable role')
        .addRoleOption((o) => o.setName('role').setDescription('The role').setRequired(true)),
    )
    .addSubcommand((s) => s.setName('list').setDescription('See which roles you can assign yourself')),

  async execute(interaction) {
    if (interaction.options.getSubcommand() === 'toggle') {
      const role = interaction.options.getRole('role', true);
      await interaction.deferReply({ flags: EPHEMERAL });
      return interaction.editReply(await toggleSelfRole(interaction, role));
    }

    const ids = db.guild(interaction.guildId).selfRoles.filter((id) => interaction.guild.roles.cache.has(id));
    if (!ids.length) return interaction.reply({ content: 'No self-assignable roles have been set up yet.', flags: EPHEMERAL });
    const embed = new EmbedBuilder()
      .setColor(0xf4a6c0)
      .setTitle('Self-assignable roles')
      .setDescription(ids.map((id) => `• <@&${id}>`).join('\n'))
      .setFooter({ text: 'Use /role toggle <role> to add or remove one.' });
    return interaction.reply({ embeds: [embed], flags: EPHEMERAL });
  },
};
