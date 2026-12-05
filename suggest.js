const {
  SlashCommandBuilder, PermissionFlagsBits: P, InteractionContextType, EmbedBuilder, MessageFlags,
} = require('discord.js');
const db = require('../../database');

const EPHEMERAL = MessageFlags.Ephemeral;

module.exports = {
  cooldown: 60,
  data: new SlashCommandBuilder()
    .setName('suggest')
    .setDescription('Send a suggestion to the server staff')
    .setContexts(InteractionContextType.Guild)
    .addStringOption((o) =>
      o.setName('suggestion').setDescription('What would you like to suggest?').setRequired(true).setMinLength(10).setMaxLength(1000),
    ),

  async execute(interaction) {
    const g = db.guild(interaction.guildId);
    const channelId = g.settings.suggestionChannelId;
    if (!channelId) {
      return interaction.reply({ content: '❌ Suggestions aren\'t set up yet. Ask an admin to run `/setup suggestions`.', flags: EPHEMERAL });
    }
    const channel = interaction.guild.channels.cache.get(channelId);
    const needed = [P.ViewChannel, P.SendMessages, P.EmbedLinks, P.AddReactions];
    if (!channel?.isTextBased() || !channel.permissionsFor(interaction.guild.members.me)?.has(needed)) {
      return interaction.reply({ content: "❌ I can't post in the suggestions channel. Please tell an admin.", flags: EPHEMERAL });
    }

    await interaction.deferReply({ flags: EPHEMERAL });
    const text = interaction.options.getString('suggestion', true);
    const id = ++g.suggestionCounter;

    const embed = new EmbedBuilder()
      .setColor(0xf4a6c0)
      .setAuthor({ name: interaction.user.tag, iconURL: interaction.user.displayAvatarURL() })
      .setTitle(`💡 Suggestion #${id}`)
      .setDescription(text)
      .addFields({ name: 'Status', value: '🕓 Pending' })
      .setTimestamp();

    const message = await channel.send({ embeds: [embed], allowedMentions: { parse: [] } });
    await message.react('👍').catch(() => {});
    await message.react('👎').catch(() => {});

    g.suggestions[id] = { id, userId: interaction.user.id, channelId: channel.id, messageId: message.id, content: text, status: 'pending', createdAt: Date.now() };
    db.save();
    return interaction.editReply(`✅ Thanks! Your suggestion was posted in ${channel} as **#${id}**.`);
  },
};
