const { Events, AuditLogEvent } = require('discord.js');
const { logModAction } = require('../utils/logger');
const { findAuditEntry } = require('../utils/audit');

module.exports = {
  name: Events.GuildBanRemove,
  async execute(ban) {
    const entry = await findAuditEntry(ban.guild, AuditLogEvent.MemberBanRemove, ban.user.id);
    if (!entry?.executor || entry.executorId === ban.client.user.id) return;
    await logModAction(ban.guild, {
      action: 'UNBAN',
      target: ban.user,
      moderator: entry.executor,
      reason: entry.reason ?? 'No reason provided',
      external: true,
    });
  },
};
