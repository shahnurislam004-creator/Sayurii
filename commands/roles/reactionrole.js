const {
  SlashCommandBuilder, PermissionFlagsBits: P, InteractionContextType, ChannelType, EmbedBuilder, MessageFlags,
} = require('discord.js');
const db = require('../../database');
const { roleProblem, parseEmojiInput } = require('../../utils/roles');

const EPHEMERAL = MessageFlags.Ephemeral;
const say = (i, content) => i.reply({ content, flags: EPHEMERAL });
const TEXT_TYPES = [ChannelType.GuildText, ChannelType.GuildAnnouncement];

const handlers = {
  async add(i) {
    const messageId = i.options.getString('message_id', true).trim();
    const rawEmoji = i.options.getString('emoji', true);
    const role = i.options.getRole('role', true);
    const channel = i.options.getChannel('channel') ?? i.channel;

    const problem = roleProblem(i.guild, role);
    if (problem) return say(i, `❌ I can't hand out **${role.name}**: ${problem}.`);

    await i.deferReply({ flags: EPHEMERAL });
    const message = await channel.messages.fetch(messageId).catch(() => null);
    if (!message) return i.editReply(`❌ I couldn't find message \`${messageId}\` in ${channel}. Use the channel option if it's elsewhere.`);

    const { key, reactWith } = parseEmojiInput(rawEmoji);
    const g = db.guild(i.guildId);
    if (g.reactionRoles.some((r) => r.messageId === message.id && r.emojiKey === key)) {
      return i.editReply('❌ That emoji is already linked to a role on this message.');
    }
    try {
      await message.react(reactWith);
    } catch {
      return i.editReply("❌ I couldn't react with that emoji. Use a standard emoji or a custom emoji from a server I'm in, and make sure I can **Add Reactions** there.");
    }

    g.reactionRoles.push({ channelId: channel.id, messageId: message.id, emojiKey: key, emojiDisplay: rawEmoji.trim(), roleId: role.id });
    db.save();
    return i.editReply(`✅ Reacting with ${rawEmoji.trim()} on [that message](${message.url}) now gives **${role.name}**.`);
  },

  async remove(i) {
    const messageId = i.options.getString('message_id', true).trim();
    const { key } = parseEmojiInput(i.options.getString('emoji', true));
    const g = db.guild(i.guildId);
    const index = g.reactionRoles.findIndex((r) => r.messageId === messageId && r.emojiKey === key);
    if (index === -1) return say(i, '❌ No reaction role matches that message and emoji. Check `/reactionrole list`.');

    const [removed] = g.reactionRoles.splice(index, 1);
    db.save();
    // Best effort: take the bot's own reaction off the message
    try {
      const channel = await i.guild.channels.fetch(removed.channelId);
      const message = await channel.messages.fetch(removed.messageId);
      await message.reactions.cache.find((r) => (r.emoji.id ?? r.emoji.name.replace(/\uFE0F/g, '')) === key)?.users.remove(i.client.user.id);
    } catch { /* message or channel may be gone; that's fine */ }
    return say(i, '✅ Reaction role removed.');
  },

  async list(i) {
    const entries = db.guild(i.guildId).reactionRoles;
    if (!entries.length) return say(i, 'No reaction roles configured. Add one with `/reactionrole add`.');
    const lines = entries.map(
      (r, n) => `**${n + 1}.** ${r.emojiDisplay} → <@&${r.roleId}> ([message](https://discord.com/channels/${i.guildId}/${r.channelId}/${r.messageId}))`,
    );
    const embed = new EmbedBuilder().setColor(0xf4a6c0).setTitle('Reaction roles').setDescription(lines.join('\n').slice(0, 4000));
    return i.reply({ embeds: [embed], flags: EPHEMERAL });
  },
};

module.exports = {
  userPermissions: [P.ManageRoles],
  botPermissions: [P.ManageRoles, P.AddReactions],
  data: new SlashCommandBuilder()
    .setName('reactionrole')
    .setDescription('Manage reaction roles')
    .setDefaultMemberPermissions(P.ManageRoles)
    .setContexts(InteractionContextType.Guild)
    .addSubcommand((s) =>
      s.setName('add').setDescription('Link an emoji on a message to a role')
        .addStringOption((o) => o.setName('message_id').setDescription('ID of the message (enable Developer Mode → right-click → Copy Message ID)').setRequired(true))
        .addStringOption((o) => o.setName('emoji').setDescription('The emoji members react with').setRequired(true))
        .addRoleOption((o) => o.setName('role').setDescription('Role to give').setRequired(true))
        .addChannelOption((o) => o.setName('channel').setDescription('Channel of the message (default: this channel)').addChannelTypes(...TEXT_TYPES)),
    )
    .addSubcommand((s) =>
      s.setName('remove').setDescription('Unlink an emoji from a role')
        .addStringOption((o) => o.setName('message_id').setDescription('ID of the message').setRequired(true))
        .addStringOption((o) => o.setName('emoji').setDescription('The emoji to unlink').setRequired(true)),
    )
    .addSubcommand((s) => s.setName('list').setDescription('List all reaction roles')),

  async execute(interaction) {
    return handlers[interaction.options.getSubcommand()](interaction);
  },
};
