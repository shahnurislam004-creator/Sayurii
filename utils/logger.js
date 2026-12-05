/**
 * Automated moderation logging.
 *  - logModAction(): records a numbered case (saved to the DB) + posts an embed.
 *  - logEvent():     posts a generic embed (voice actions, setup changes...).
 */
const { EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const db = require('../database');
const { formatDuration } = require('./time');

const ACTIONS = {
  BAN: { label: 'Ban', emoji: '🔨', color: 0xe74c3c },
  UNBAN: { label: 'Unban', emoji: '✅', color: 0x2ecc71 },
  KICK: { label: 'Kick', emoji: '👢', color: 0xe67e22 },
  TIMEOUT: { label: 'Timeout', emoji: '⏳', color: 0xf1c40f },
  UNTIMEOUT: { label: 'Timeout Removed', emoji: '🔓', color: 0x2ecc71 },
};

const trim = (text, max = 1000) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

async function sendLog(guild, embed) {
  const channelId = db.guild(guild.id).settings.logChannelId;
  if (!channelId) return false;
  try {
    const channel = guild.channels.cache.get(channelId) ?? (await guild.channels.fetch(channelId));
    if (!channel?.isTextBased()) return false;
    const me = guild.members.me ?? (await guild.members.fetchMe());
    const perms = channel.permissionsFor(me);
    const needed = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks];
    if (!perms?.has(needed)) {
      console.warn(`[logger] Missing permissions to log in #${channel.name} (${guild.name}).`);
      return false;
    }
    await channel.send({ embeds: [embed], allowedMentions: { parse: [] } });
    return true;
  } catch (err) {
    console.error(`[logger] Failed to send log in guild ${guild.id}:`, err.message);
    return false;
  }
}

async function logModAction(guild, { action, target, moderator, reason = 'No reason provided', durationMs = null, external = false }) {
  const meta = ACTIONS[action];
  const g = db.guild(guild.id);
  const caseId = ++g.caseCounter;

  g.cases.push({
    caseId,
    action,
    userId: target.id,
    username: target.username,
    moderatorId: moderator.id,
    reason,
    durationMs,
    timestamp: Date.now(),
  });
  if (g.cases.length > 10_000) g.cases.shift();
  db.save();

  const embed = new EmbedBuilder()
    .setColor(meta.color)
    .setTitle(`${meta.emoji} ${meta.label} | Case #${caseId}`)
    .setThumbnail(target.displayAvatarURL())
    .addFields(
      { name: 'User', value: `${target} \`${target.id}\``, inline: true },
      { name: 'Moderator', value: `${moderator} \`${moderator.id}\``, inline: true },
    )
    .setTimestamp();
  if (durationMs) embed.addFields({ name: 'Duration', value: formatDuration(durationMs), inline: true });
  embed.addFields({ name: 'Reason', value: trim(reason) });
  if (external) embed.setFooter({ text: 'Performed outside Sayuri (detected via audit log)' });

  await sendLog(guild, embed);
  return caseId;
}

async function logEvent(guild, { title, description, color = 0x5865f2, fields = [] }) {
  const embed = new EmbedBuilder()
    .setColor(color)
    .setTitle(title)
    .setDescription(trim(description, 4000))
    .setTimestamp();
  if (fields.length) embed.addFields(fields);
  return sendLog(guild, embed);
}

module.exports = { logModAction, logEvent };
