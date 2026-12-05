const {
  SlashCommandBuilder, PermissionFlagsBits: P, InteractionContextType, EmbedBuilder, OverwriteType, MessageFlags,
} = require('discord.js');
const db = require('../../database');
const { transferOwnership, voiceOccupants, safeRename } = require('../../utils/voice');
const { logEvent } = require('../../utils/logger');

const EPHEMERAL = MessageFlags.Ephemeral;
const ok = (i, text) => i.reply({ content: `✅ ${text}`, flags: EPHEMERAL });
const fail = (i, text) => i.reply({ content: `❌ ${text}`, flags: EPHEMERAL });
const logVoice = (i, title, description) => logEvent(i.guild, { title, description, color: 0x5865f2 });

/**
 * Finds the temp channel the user is in and checks ownership.
 * Server administrators may manage any temporary channel.
 */
function getContext(i, { ownerOnly = true } = {}) {
  const vc = i.member.voice.channel;
  if (!vc) return { error: 'Join your temporary voice channel first.' };
  const info = db.getTemp(vc.id);
  if (!info) return { error: "You're not in a temporary voice channel." };
  const isAdmin = i.memberPermissions.has(P.Administrator);
  if (ownerOnly && info.ownerId !== i.user.id && !isAdmin) {
    return { error: `Only the channel owner (<@${info.ownerId}>) can do that. If they've left, use \`/voice claim\`.` };
  }
  return { vc, info, isAdmin };
}

/** Shared protection when targeting another member. */
function guardTarget(i, ctx, user, member) {
  if (user.id === i.user.id) return "You can't do that to yourself.";
  if (user.id === i.client.user.id) return "I can't be targeted.";
  if (member?.permissions.has(P.Administrator) && !ctx.isAdmin) return "You can't target an administrator.";
  return null;
}

const handlers = {
  async lock(i) {
    const ctx = getContext(i);
    if (ctx.error) return fail(i, ctx.error);
    await ctx.vc.permissionOverwrites.edit(i.guild.roles.everyone, { Connect: false }, { reason: `Locked by ${i.user.tag}` });
    await logVoice(i, '🔒 Voice channel locked', `${i.user} locked ${ctx.vc}.`);
    return ok(i, 'Channel locked. Nobody new can join. Use `/voice permit` to let specific people in.');
  },

  async unlock(i) {
    const ctx = getContext(i);
    if (ctx.error) return fail(i, ctx.error);
    await ctx.vc.permissionOverwrites.edit(i.guild.roles.everyone, { Connect: null }, { reason: `Unlocked by ${i.user.tag}` });
    await logVoice(i, '🔓 Voice channel unlocked', `${i.user} unlocked ${ctx.vc}.`);
    return ok(i, 'Channel unlocked.');
  },

  async kick(i) {
    const ctx = getContext(i);
    if (ctx.error) return fail(i, ctx.error);
    const user = i.options.getUser('user', true);
    const member = i.options.getMember('user');
    const problem = guardTarget(i, ctx, user, member);
    if (problem) return fail(i, problem);
    if (!member || member.voice.channelId !== ctx.vc.id) return fail(i, `${user} isn't in your channel.`);

    await member.voice.disconnect(`Kicked from temporary VC by ${i.user.tag}`);
    await logVoice(i, '👢 Voice kick', `${i.user} kicked ${user} from ${ctx.vc}.`);
    return ok(i, `Disconnected ${user}. They can rejoin unless you \`/voice ban\` them.`);
  },

  async ban(i) {
    const ctx = getContext(i);
    if (ctx.error) return fail(i, ctx.error);
    const user = i.options.getUser('user', true);
    const member = i.options.getMember('user');
    const problem = guardTarget(i, ctx, user, member);
    if (problem) return fail(i, problem);

    await ctx.vc.permissionOverwrites.edit(user, { Connect: false }, { reason: `Voice-banned by ${i.user.tag}` });
    if (member?.voice.channelId === ctx.vc.id) await member.voice.disconnect(`Banned from temporary VC by ${i.user.tag}`);
    await logVoice(i, '🚫 Voice ban', `${i.user} banned ${user} from ${ctx.vc}.`);
    return ok(i, `${user} can no longer join this channel.`);
  },

  async unban(i) {
    const ctx = getContext(i);
    if (ctx.error) return fail(i, ctx.error);
    const user = i.options.getUser('user', true);
    if (!ctx.vc.permissionOverwrites.cache.get(user.id)?.deny.has(P.Connect)) return fail(i, `${user} isn't banned from this channel.`);

    await ctx.vc.permissionOverwrites.delete(user, `Voice-unbanned by ${i.user.tag}`);
    await logVoice(i, '✅ Voice unban', `${i.user} unbanned ${user} from ${ctx.vc}.`);
    return ok(i, `${user} can join again.`);
  },

  async permit(i) {
    const ctx = getContext(i);
    if (ctx.error) return fail(i, ctx.error);
    const user = i.options.getUser('user', true);
    await ctx.vc.permissionOverwrites.edit(user, { ViewChannel: true, Connect: true }, { reason: `Permitted by ${i.user.tag}` });
    await logVoice(i, '🎟️ Voice permit', `${i.user} permitted ${user} to join ${ctx.vc}.`);
    return ok(i, `${user} can join even while the channel is locked.`);
  },

  async transfer(i) {
    const ctx = getContext(i);
    if (ctx.error) return fail(i, ctx.error);
    const user = i.options.getUser('user', true);
    const member = i.options.getMember('user');
    if (!member || user.bot) return fail(i, 'Pick a (human) member of this server.');
    if (user.id === ctx.info.ownerId) return fail(i, `${user} is already the owner.`);
    if (member.voice.channelId !== ctx.vc.id) return fail(i, `${user} must be in the channel to receive ownership.`);

    await transferOwnership(ctx.vc, member, { reason: `Transferred by ${i.user.tag}` });
    return ok(i, `${user} is now the owner of ${ctx.vc}.`);
  },

  async claim(i) {
    const ctx = getContext(i, { ownerOnly: false });
    if (ctx.error) return fail(i, ctx.error);
    if (ctx.info.ownerId === i.user.id) return fail(i, 'You already own this channel.');
    if (voiceOccupants(ctx.vc).has(ctx.info.ownerId)) return fail(i, `The owner (<@${ctx.info.ownerId}>) is still in the channel.`);

    await transferOwnership(ctx.vc, i.member, { reason: `Claimed by ${i.user.tag}` });
    return ok(i, `You are now the owner of ${ctx.vc}.`);
  },

  async rename(i) {
    const ctx = getContext(i);
    if (ctx.error) return fail(i, ctx.error);
    const name = i.options.getString('name', true).trim();
    await i.deferReply({ flags: EPHEMERAL });
    if (!(await safeRename(ctx.vc, name))) {
      return i.editReply('❌ Discord only allows renaming a channel **twice every 10 minutes**. Try again later.');
    }
    await logVoice(i, '✏️ Voice channel renamed', `${i.user} renamed their channel to **${name}**.`);
    return i.editReply(`✅ Renamed to **${name}**.`);
  },

  async limit(i) {
    const ctx = getContext(i);
    if (ctx.error) return fail(i, ctx.error);
    const amount = i.options.getInteger('amount', true);
    await ctx.vc.setUserLimit(amount, `Set by ${i.user.tag}`);
    return ok(i, amount === 0 ? 'User limit removed.' : `User limit set to **${amount}**.`);
  },

  async info(i) {
    const ctx = getContext(i, { ownerOnly: false });
    if (ctx.error) return fail(i, ctx.error);
    const { vc, info } = ctx;
    const locked = !vc.permissionsFor(i.guild.roles.everyone).has(P.Connect);
    const banned = vc.permissionOverwrites.cache.filter((o) => o.type === OverwriteType.Member && o.deny.has(P.Connect));
    const embed = new EmbedBuilder()
      .setColor(0xf4a6c0)
      .setTitle(`🎙️ ${vc.name}`)
      .addFields(
        { name: 'Owner', value: `<@${info.ownerId}>`, inline: true },
        { name: 'Status', value: locked ? '🔒 Locked' : '🔓 Unlocked', inline: true },
        { name: 'Members', value: `${voiceOccupants(vc).size}/${vc.userLimit || '∞'}`, inline: true },
        { name: 'Banned', value: banned.size ? banned.map((o) => `<@${o.id}>`).join(', ').slice(0, 1000) : 'Nobody' },
      );
    return i.reply({ embeds: [embed], flags: EPHEMERAL });
  },
};

const userOption = (desc) => (o) => o.setName('user').setDescription(desc).setRequired(true);

module.exports = {
  data: new SlashCommandBuilder()
    .setName('voice')
    .setDescription('Manage your temporary voice channel')
    .setContexts(InteractionContextType.Guild)
    .addSubcommand((s) => s.setName('lock').setDescription('Stop new people from joining your channel'))
    .addSubcommand((s) => s.setName('unlock').setDescription('Let everyone join your channel again'))
    .addSubcommand((s) => s.setName('kick').setDescription('Disconnect someone from your channel').addUserOption(userOption('Member to kick')))
    .addSubcommand((s) => s.setName('ban').setDescription('Permanently block someone from your channel').addUserOption(userOption('Member to ban')))
    .addSubcommand((s) => s.setName('unban').setDescription('Allow a banned member back in').addUserOption(userOption('Member to unban')))
    .addSubcommand((s) => s.setName('permit').setDescription('Allow someone in even while locked').addUserOption(userOption('Member to permit')))
    .addSubcommand((s) => s.setName('transfer').setDescription('Give your channel to another member').addUserOption(userOption('New owner (must be in the channel)')))
    .addSubcommand((s) => s.setName('claim').setDescription('Take ownership if the owner has left'))
    .addSubcommand((s) =>
      s.setName('rename').setDescription('Rename your channel')
        .addStringOption((o) => o.setName('name').setDescription('New name').setRequired(true).setMinLength(1).setMaxLength(100)),
    )
    .addSubcommand((s) =>
      s.setName('limit').setDescription('Set a user limit (0 = unlimited)')
        .addIntegerOption((o) => o.setName('amount').setDescription('0-99').setRequired(true).setMinValue(0).setMaxValue(99)),
    )
    .addSubcommand((s) => s.setName('info').setDescription('Show details about your channel')),

  async execute(interaction) {
    return handlers[interaction.options.getSubcommand()](interaction);
  },
};
