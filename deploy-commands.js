/** Registers all slash commands with Discord. Run with: npm run deploy */
const { REST, Routes } = require('discord.js');
const config = require('./config');
const { loadCommands } = require('./utils/loadCommands');

(async () => {
  const body = loadCommands().map((command) => command.data.toJSON());
  const rest = new REST({ version: '10' }).setToken(config.token);

  try {
    if (config.guildId) {
      await rest.put(Routes.applicationGuildCommands(config.clientId, config.guildId), { body });
      console.log(`✅ Registered ${body.length} commands in guild ${config.guildId} (available immediately).`);
    } else {
      await rest.put(Routes.applicationCommands(config.clientId), { body });
      console.log(`✅ Registered ${body.length} global commands (can take up to an hour to appear).`);
    }
  } catch (err) {
    console.error('❌ Failed to register commands:', err);
    process.exit(1);
  }
})();
