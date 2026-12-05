const {
  SlashCommandBuilder, PermissionFlagsBits: P, InteractionContextType, ChannelType, EmbedBuilder, MessageFlags,
} = require('discord.js');
const db = require('../../utils/database');
const { logEvent } = require('../../../utils/database');

const TEXT_TYPES = [ChannelType.GuildText, ChannelType.GuildAnnouncement];
const EPHEMERAL = MessageFlags.Ephemeral;
const say = (i, content) => i.reply({ content, flags: EPHEMERAL });

const handlers = {
  async logs(i) {
    const picked = i.options.getChannel('channel', true);
    const channel = i.guild.channels.cache.get(picked.id);
    if (!channel?.permissionsFor(i.guild.members.me)?.has([P.ViewChannel, P.SendMessages, P.EmbedLinks])) {
      return say(i, `❌ I need **View Channel**, **Send Messages** and **Embed Links** in ${picked}.`);
    }
    db.guild(i.guildId).settings.logChannelId = channel.id;
    db.save();
    await logEvent(i.guild, {
      title: '📋 Logging enabled',
      description: `Sayuri will record moderation and voice actions here.\nConfigured by ${i.user}.`,
      color: 0x2ecc71,
    });
    return say(i, `✅ Moderation logs will be sent to ${channel}.`);
  },

  async suggestions(i) {
    const picked = i.options.getChannel('channel', true);
    const channel = i.guild.channels.cache.get(picked.id);
    if (!channel?.permissionsFor(i.guild.members.me)?.has([P.ViewChannel, P.SendMessages, P.EmbedLinks, P.AddReactions])) {
      return say(i, `❌ I need **View Channel**, **Send Messages**, **Embed Links** and **Add Reactions** in ${picked}.`);
    }
    db.guild(i.guildId).settings.suggestionChannelId = channel.id;
    db.save();
    return say(i, `✅ Suggestions will be posted in ${channel}.`);
  },

  async voicehub(i) {
    if (!i.guild.members.me.permissions.has([P.ManageChannels, P.MoveMembers])) {
      return say(i, '❌ I need the **Manage Channels** and **Move Members** permissions first.');
    }
    await i.deferReply({ flags: EPHEMERAL });

    let hub = i.options.getChannel('channel');
    let note = '';
    if (hub) {
      hub = i.guild.channels.cache.get(hub.id);
    } else {
      const category = await i.guild.channels.create({ name: 'Temporary Voice', type: ChannelType.GuildCategory });
      hub = await i.guild.channels.create({ name: '➕ Join to Create', type: ChannelType.GuildVoice, parent: category.id });
      note = '\n*I created a new category and hub channel for you. Feel free to rename or move them.*';
    }
    db.guild(i.guildId).settings.hubChannelId = hub.id;
    db.save();
    return i.editReply(`✅ Joining ${hub} will now create a personal temporary voice channel.${note}`);
  },

  async view(i) {
    const s = db.guild(i.guildId).settings;
    const show = (id) => (id ? `<#${id}>` : '*Not set*');
    const embed = new EmbedBuilder()
      .setColor(0xf4a6c0)
      .setTitle('Sayuri configuration')
      .addFields(
        { name: 'Mod log channel', value: show(s.logChannelId), inline: true },
        { name: 'Suggestions channel', value: show(s.suggestionChannelId), inline: true },
        { name: 'Voice hub', value: show(s.hubChannelId), inline: true },
      );
    return i.reply({ embeds: [embed], flags: EPHEMERAL });
  },
};

module.exports = {
  userPermissions: [P.Administrator],
  data: new SlashCommandBuilder()
    .setName('setup')
    .setDescription('Configure Sayuri (administrators only)')
    .setDefaultMemberPermissions(P.Administrator)
    .setContexts(InteractionContextType.Guild)
    .addSubcommand((s) =>
      s.setName('logs').setDescription('Set the channel where all moderation actions are logged')
        .addChannelOption((o) => o.setName('channel').setDescription('Log channel').addChannelTypes(...TEXT_TYPES).setRequired(true)),
    )
    .addSubcommand((s) =>
      s.setName('suggestions').setDescription('Set the channel where suggestions are posted')
        .addChannelOption((o) => o.setName('channel').setDescription('Suggestions channel').addChannelTypes(...TEXT_TYPES).setRequired(true)),
    )
    .addSubcommand((s) =>
      s.setName('voicehub').setDescription('Set (or auto-create) the "Join to Create" voice channel')
        .addChannelOption((o) => o.setName('channel').setDescription('Existing voice channel to use as the hub (leave empty to create one)').addChannelTypes(ChannelType.GuildVoice)),
    )
    .addSubcommand((s) => s.setName('view').setDescription('Show the current configuration')),

  async execute(interaction) {
    return handlers[interaction.options.getSubcommand()](interaction);
  },
};
