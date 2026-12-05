const { PermissionFlagsBits: P } = require('discord.js');
const db = require('../database');

/** Roles with these permissions can never be handed out automatically. */
const DANGEROUS = [
  P.Administrator, P.ManageGuild, P.ManageRoles, P.ManageChannels, P.BanMembers,
  P.KickMembers, P.ModerateMembers, P.ManageMessages, P.ManageWebhooks,
];

/** Returns a human-readable reason the bot can't hand out this role, or null if it's fine. */
function roleProblem(guild, role) {
  if (role.id === guild.id) return 'the @everyone role cannot be assigned';
  if (role.managed) return 'it is managed by an integration or bot';
  const me = guild.members.me;
  if (!me.permissions.has(P.ManageRoles)) return 'I need the **Manage Roles** permission';
  if (role.position >= me.roles.highest.position) return "it's higher than (or equal to) my highest role. Move my role above it";
  if (role.permissions.any(DANGEROUS)) return 'it has elevated moderation/admin permissions';
  return null;
}

/** Toggle a role from the self-assignable list on the interacting member. */
async function toggleSelfRole(interaction, role) {
  const g = db.guild(interaction.guildId);
  if (!g.selfRoles.includes(role.id)) return '❌ That role is not self-assignable. See `/role list`.';

  const problem = roleProblem(interaction.guild, role);
  if (problem) return `❌ I can't manage **${role.name}** right now: ${problem}.`;

  const member = interaction.member;
  if (member.roles.cache.has(role.id)) {
    await member.roles.remove(role, 'Self-assignable role removed');
    return `➖ Removed **${role.name}**.`;
  }
  await member.roles.add(role, 'Self-assignable role added');
  return `➕ You now have **${role.name}**.`;
}

// ---- Reaction role helpers ----
const normalize = (s) => s.replace(/\uFE0F/g, ''); // strip emoji variation selector

/** Accepts "😀" or "<:name:123>" / "<a:name:123>". */
function parseEmojiInput(raw) {
  const input = raw.trim();
  const custom = /^<a?:\w+:(\d+)>$/.exec(input);
  if (custom) return { key: custom[1], reactWith: input };
  return { key: normalize(input), reactWith: input };
}

const reactionKey = (emoji) => emoji.id ?? normalize(emoji.name ?? '');

function findReactionRole(guildId, messageId, emoji) {
  const key = reactionKey(emoji);
  return db.guild(guildId).reactionRoles.find((r) => r.messageId === messageId && r.emojiKey === key) ?? null;
}

module.exports = { roleProblem, toggleSelfRole, parseEmojiInput, reactionKey, findReactionRole };
