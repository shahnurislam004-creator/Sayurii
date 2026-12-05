const { PermissionFlagsBits } = require('discord.js');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Finds a recent audit-log entry for an action (used to log actions done outside Sayuri). */
async function findAuditEntry(guild, type, targetId) {
  const me = guild.members.me ?? (await guild.members.fetchMe().catch(() => null));
  if (!me?.permissions.has(PermissionFlagsBits.ViewAuditLog)) return null;
  await sleep(1500); // audit log entries can lag behind gateway events
  const logs = await guild.fetchAuditLogs({ type, limit: 6 }).catch(() => null);
  return logs?.entries.find((e) => e.targetId === targetId && Date.now() - e.createdTimestamp < 15_000) ?? null;
}

module.exports = { findAuditEntry };
