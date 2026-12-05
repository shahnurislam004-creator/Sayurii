const { Events, ActivityType } = require('discord.js');
const { cleanupStale } = require('../utils/voice');

module.exports = {
  name: Events.ClientReady,
  once: true,
  async execute(client) {
    console.log(`✅ Sayuri is online as ${client.user.tag} (${client.guilds.cache.size} server(s))`);
    client.user.setPresence({ activities: [{ name: 'over the server 🌸', type: ActivityType.Watching }], status: 'online' });
    await cleanupStale(client);
  },
};
