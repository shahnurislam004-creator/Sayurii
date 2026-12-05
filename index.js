/**
 * Sayuri 🌸 - moderation, role management and dynamic voice channels.
 * Entry point: loads commands + events, then logs in.
 */
const fs = require('node:fs');
const path = require('node:path');
const { Client, Collection, GatewayIntentBits, Partials } = require('discord.js');
const config = require('./config');
const db = require('../../../utils/database');
const { loadCommands } = require('./utils/loadCommands');

const client = new Client({
  // None of these are "privileged" intents, so no extra toggles are needed in the Developer Portal.
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildMessageReactions,
    GatewayIntentBits.GuildModeration,
  ],
  // Needed so reactions on old (uncached) messages still trigger reaction roles.
  partials: [Partials.Message, Partials.Channel, Partials.Reaction, Partials.User],
});

// ---- Commands ----
client.commands = new Collection();
for (const command of loadCommands()) client.commands.set(command.data.name, command);
console.log(`📦 Loaded ${client.commands.size} commands.`);

// ---- Events ----
const eventsDir = path.join(__dirname, 'events');
for (const file of fs.readdirSync(eventsDir).filter((f) => f.endsWith('.js'))) {
  const event = require(path.join(eventsDir, file));
  const handler = async (...args) => {
    try {
      await event.execute(...args);
    } catch (err) {
      console.error(`[event:${event.name}] Unhandled error:`, err);
    }
  };
  if (event.once) client.once(event.name, handler);
  else client.on(event.name, handler);
}

// ---- Safety nets & graceful shutdown ----
process.on('unhandledRejection', (err) => console.error('[unhandledRejection]', err));
process.on('uncaughtException', (err) => console.error('[uncaughtException]', err));
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    console.log(`\n${signal} received, saving data and shutting down...`);
    try { db.flush(); } catch (err) { console.error(err); }
    client.destroy();
    process.exit(0);
  });
}

client.login(config.token).catch((err) => {
  console.error('❌ Login failed. Check DISCORD_TOKEN in your .env file.\n', err.message);
  process.exit(1);
});

/* =============================================================================
 *  SAYURI SETUP GUIDE
 * =============================================================================
 *
 *  1) INSTALL NODE.JS
 *     Node.js 18.17 or newer: https://nodejs.org   (check with: node -v)
 *
 *  2) CREATE THE BOT
 *     - https://discord.com/developers/applications -> New Application -> "Sayuri"
 *     - Copy the "Application ID" (General Information)  -> this is CLIENT_ID
 *     - Bot tab -> Reset Token -> copy it                 -> this is DISCORD_TOKEN
 *     - No privileged intents are required.
 *
 *  3) INVITE IT
 *     OAuth2 -> URL Generator -> scopes: "bot" and "applications.commands".
 *     Bot permissions: Manage Roles, Manage Channels, Kick Members, Ban Members,
 *     Moderate Members, Move Members, View Channels, Send Messages, Embed Links,
 *     Add Reactions, Read Message History, View Audit Log.
 *     (Or use this URL, replacing YOUR_CLIENT_ID:
 *      https://discord.com/oauth2/authorize?client_id=YOUR_CLIENT_ID&scope=bot%20applications.commands&permissions=1099796925654 )
 *     IMPORTANT: in Server Settings -> Roles, drag Sayuri's role ABOVE the roles
 *     she should manage/assign, otherwise Discord will refuse those actions.
 *
 *  4) INSTALL DEPENDENCIES  (inside the project folder)
 *        npm install
 *
 *  5) SET THE TOKEN IN AN ENVIRONMENT FILE
 *     Copy ".env.example" to ".env" and fill it in:
 *        DISCORD_TOKEN=your-bot-token
 *        CLIENT_ID=your-application-id
 *        GUILD_ID=your-test-server-id      (optional, makes commands appear instantly)
 *     Never share or commit .env  (it is already in .gitignore).
 *
 *  6) REGISTER THE SLASH COMMANDS  (run once, and again whenever commands change)
 *        npm run deploy
 *
 *  7) RUN THE BOT
 *        npm start            (or: npm run dev   to auto-restart on file changes)
 *
 *  8) CONFIGURE IT IN DISCORD  (needs Administrator)
 *        /setup logs channel:#mod-logs        -> where every action is recorded
 *        /setup suggestions channel:#ideas    -> where /suggest posts go
 *        /setup voicehub                      -> creates "➕ Join to Create"
 *                                               (or pass channel: to use your own)
 *
 *  FEATURE CHEAT SHEET
 *     Moderation   /ban /unban /kick /timeout /untimeout /cases
 *     Reaction     /reactionrole add|remove|list
 *     Self roles   /selfrole add|remove|panel   (admin)   /role toggle|list (members)
 *     Voice        /voice lock|unlock|kick|ban|unban|permit|transfer|claim|rename|limit|info
 *     Suggestions  /suggest   /suggestion approve|deny
 *
 *  TROUBLESHOOTING
 *     - "Missing Permissions": Sayuri's role must be above the target's/role's top role.
 *     - Commands don't show up: re-run `npm run deploy`; global commands can take ~1 hour.
 *     - No logs appearing: run `/setup view` and check the bot can send embeds there.
 *     - Data (cases, reaction roles, voice channels) is stored in ./data/db.json.
 * ============================================================================= */
