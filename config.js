require('dotenv').config();

const { DISCORD_TOKEN, CLIENT_ID, GUILD_ID } = process.env;

const missing = ['DISCORD_TOKEN', 'CLIENT_ID'].filter((key) => !process.env[key]);
if (missing.length) {
  console.error(
    `❌ Missing required environment variable(s): ${missing.join(', ')}\n` +
      '   Copy .env.example to .env and fill in the values.',
  );
  process.exit(1);
}

module.exports = {
  token: DISCORD_TOKEN,
  clientId: CLIENT_ID,
  guildId: GUILD_ID || null,
  brandColor: 0xf4a6c0,
};
