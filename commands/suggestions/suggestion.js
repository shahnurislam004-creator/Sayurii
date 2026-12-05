const {
  SlashCommandBuilder, PermissionFlagsBits: P, InteractionContextType, EmbedBuilder, MessageFlags,
} = require('discord.js');
const db = require('../../database');
const { logEvent } = require('../../utils/logger');

const EPHEMERAL = MessageFlags.Ephemeral;

async function resolve(i, status) {
  const id = i.options.getInteger('id', true);
  const reason = i.options.getString('reason') ?? 'No reason provided';
  const entry = db.guild(i.guildId).suggestions[id];
  if (!entry) return i.reply({ content: `❌ Suggestion #${id} doesn't exist.`, flags: EPHEMERAL });

  await i.deferReply({ flags: EPHEMERAL });
  const approved = status === 'approved';
  try {
    const channel = await i.guild.channels.fetch(entry.channelId);
    const message = await channel.messages.fetch(entry.messageId);
    const embed = EmbedBuilder.from(message.embeds[0])
      .setColor(approved ? 0x2ecc71 : 0xe74c3c)
      .setFields({ name: `${approved ? '✅ Approved' : '❌ Denied'} by ${i.user.tag}`, value: reason.slice(0, 1000) });
    await message.edit({ embeds: [embed] });
  } catch (err) {
    return i.editReply(`❌ I couldn't update the suggestion message (was it deleted?): \`${err.message}\``);
  }

  entry.status = status;
  db.save();
  await logEvent(i.guild, {
    title: `${approved ? '✅' : '❌'} Suggestion #${id} ${status}`,
    description: `${i.user} ${status} a suggestion from <@${entry.userId}>.\n**Reason:** ${reason}`,
    color: approved ? 0x2ecc71 : 0xe74c3c,
  });
  return i.editReply(`${approved ? '✅' : '❌'} Suggestion #${id} marked as **${status}**.`);
}

module.exports = {
  userPermissions: [P.ManageGuild],
  data: new SlashCommandBuilder()
    .setName('suggestion')
    .setDescription('Staff: approve or deny a suggestion')
    .setDefaultMemberPermissions(P.ManageGuild)
    .setContexts(InteractionContextType.Guild)
    .addSubcommand((s) =>
      s.setName('approve').setDescription('Approve a suggestion')
        .addIntegerOption((o) => o.setName('id').setDescription('Suggestion number').setRequired(true).setMinValue(1))
        .addStringOption((o) => o.setName('reason').setDescription('Optional note').setMaxLength(500)),
    )
    .addSubcommand((s) =>
      s.setName('deny').setDescription('Deny a suggestion')
        .addIntegerOption((o) => o.setName('id').setDescription('Suggestion number').setRequired(true).setMinValue(1))
        .addStringOption((o) => o.setName('reason').setDescription('Optional note').setMaxLength(500)),
    ),

  async execute(interaction) {
    return resolve(interaction, interaction.options.getSubcommand() === 'approve' ? 'approved' : 'denied');
  },
};
