const { Events } = require('discord.js');
const db = require('../database');

module.exports = {
  name: Events.ChannelDelete,
  execute(channel) {
    if (!channel.guild) return;
    db.deleteTemp(channel.id);
    const { settings } = db.guild(channel.guild.id);
    for (const key of ['hubChannelId', 'logChannelId', 'suggestionChannelId']) {
      if (settings[key] === channel.id) {
        delete settings[key];
        db.save();
      }
    }
  },
};
