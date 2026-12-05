const { Events } = require('discord.js');
const { findReactionRole, roleProblem } = require('../utils/roles');

module.exports = {
  name: Events.MessageReactionAdd,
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
    if (roleProblem(guild, role)) return console.warn(`[reactionrole] Can't assign ${role.name} in ${guild.name}.`);

    const member = await guild.members.fetch(user.id).catch(() => null);
    await member?.roles.add(role, 'Reaction role').catch((err) => console.warn('[reactionrole] add failed:', err.message));
  },
};
