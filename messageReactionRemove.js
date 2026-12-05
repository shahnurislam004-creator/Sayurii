const { Events } = require('discord.js');
const { findReactionRole, roleProblem } = require('../utils/roles');

module.exports = {
  name: Events.MessageReactionRemove,
  async execute(reaction, user) {
    if (user.partial) user = await user.fetch().catch(() => user);
    if (user.bot || user.id === reaction.client.user.id) return;

    const guildId = reaction.message.guildId;
    if (!guildId) return;
    const entry = findReactionRole(guildId, reaction.message.id, reaction.emoji);
    if (!entry) return;

    const guild = reaction.client.guilds.cache.get(guildId);
    const role = guild?.roles.cache.get(entry.roleId);
    if (!role) return;
    if (roleProblem(guild, role)) return;

    const member = await guild.members.fetch(user.id).catch(() => null);
    await member?.roles.remove(role, 'Reaction role removed').catch((err) => console.warn('[reactionrole] remove failed:', err.message));
  },
};
