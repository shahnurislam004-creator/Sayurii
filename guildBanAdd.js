const { Events, AuditLogEvent } = require('discord.js');
const { logModAction } = require('../utils/logger');
const { findAuditEntry } = require('../utils/audit');

// Logs bans performed manually (Discord UI / other bots). Bans done through Sayuri are logged by the command.
module.exports = {
  name: Events.GuildBanAdd,
  async execute(ban) {
    const entry = await findAuditEntry(ban.guild, AuditLogEvent.MemberBanAdd, ban.user.id);
    if (!entry?.executor || entry.executorId === ban.client.user.id) return;
    await logModAction(ban.guild, {
      action: 'BAN',
      target: ban.user,
      moderator: entry.executor,
      reason: entry.reason ?? 'No reason provided',
      external: true,
    });
  },
};
