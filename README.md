# 🌸 Sayuri

A Discord bot for **moderation**, **role assignment** and **dynamic voice channels**, built with Node.js and discord.js v14.

## Features

| Area | What it does |
|---|---|
| Moderation | `/ban`, `/unban`, `/kick`, `/timeout`, `/untimeout`, `/cases`. Reasons are required to be logged, hierarchy-checked, DM'd to the user, and saved as numbered cases. |
| Logging | Every action is posted as an embed in a dedicated log channel (`/setup logs`). Bans/unbans done manually in Discord are caught through the audit log too. |
| Reaction roles | `/reactionrole add\|remove\|list`: react to a message to get a role, un-react to lose it. |
| Self-assign roles | `/selfrole add\|remove\|panel` (staff) and `/role toggle\|list` (members). `panel` posts a button panel. |
| Dynamic voice | Join the hub channel → Sayuri creates your own channel and makes you owner. Empty channels are deleted automatically. |
| Voice management | `/voice lock\|unlock\|kick\|ban\|unban\|permit\|transfer\|claim\|rename\|limit\|info`. If the owner leaves, ownership moves to someone still inside. |
| Suggestions | `/suggest` posts an embed with 👍/👎. Staff use `/suggestion approve\|deny`. |

Safety: commands check permissions at runtime (not just Discord's UI defaults), role hierarchy is enforced, roles with admin/moderation permissions can never be self-assigned, and every handler is wrapped in error handling. Server **administrators** can manage any temporary voice channel.

## Project structure

```
sayuri/
├── package.json
├── .env.example          ← copy to .env
├── .gitignore
├── README.md
└── src/
    ├── index.js          ← entry point (setup guide is also at the bottom of this file)
    ├── deploy-commands.js← registers slash commands
    ├── config.js         ← loads/validates environment variables
    ├── database.js       ← JSON file storage (data/db.json)
    ├── commands/
    │   ├── moderation/   ban, unban, kick, timeout, untimeout, cases
    │   ├── admin/        setup
    │   ├── roles/        reactionrole, selfrole, role
    │   ├── suggestions/  suggest, suggestion
    │   └── voice/        voice
    ├── events/           ready, interactionCreate, voiceStateUpdate, channelDelete,
    │                     messageReactionAdd/Remove, guildBanAdd/Remove
    └── utils/            logger, voice engine, roles, permissions, time, dm, audit, ...
```

## Setup guide

### 1. Requirements
Node.js **18.17 or newer** (`node -v`). Get it at https://nodejs.org.

### 2. Create the bot
1. Go to https://discord.com/developers/applications → **New Application** → name it *Sayuri*.
2. **General Information** → copy the **Application ID** (this is `CLIENT_ID`).
3. **Bot** tab → **Reset Token** → copy it (this is `DISCORD_TOKEN`). Keep it secret.
4. No privileged intents are required.

### 3. Invite the bot
Use this URL (replace `YOUR_CLIENT_ID`):

```
https://discord.com/oauth2/authorize?client_id=YOUR_CLIENT_ID&scope=bot%20applications.commands&permissions=1099796925654
```

That grants: Manage Roles, Manage Channels, Kick/Ban/Moderate Members, Move Members, View Channels, Send Messages, Embed Links, Add Reactions, Read Message History, View Audit Log.

> **Important:** in *Server Settings → Roles*, drag Sayuri's role **above** any role she needs to assign or any member she should moderate.

### 4. Install dependencies
```bash
cd sayuri
npm install
```

### 5. Set the token in an environment file
```bash
cp .env.example .env      # Windows: copy .env.example .env
```
Open `.env` and fill in:
```
DISCORD_TOKEN=your-bot-token
CLIENT_ID=your-application-id
GUILD_ID=your-test-server-id     # optional: instant command registration for one server
```
Never commit or share `.env`.

### 6. Register slash commands
```bash
npm run deploy
```
Run this once, and again whenever you add or change commands. With `GUILD_ID` set they appear instantly; globally it can take up to an hour.

### 7. Run the bot
```bash
npm start          # normal
npm run dev        # auto-restart on file changes
```

### 8. Configure it in your server (Administrator)
```
/setup logs channel:#mod-logs
/setup suggestions channel:#suggestions
/setup voicehub                       (creates a "➕ Join to Create" channel; or pass channel: to use your own)
/setup view                           (shows the current configuration)
```

## Usage notes

- **Timeout durations:** `30m`, `2h`, `1d`, `1w` (max 28 days).
- **Reaction roles:** enable Developer Mode in Discord, right-click a message → *Copy Message ID*, then `/reactionrole add message_id:… emoji:🎮 role:@Gamer`.
- **Voice channels:** locking uses `@everyone` Connect denial; use `/voice permit` to let specific people in. Voice bans are per channel and disappear with it. Discord only allows **2 renames per 10 minutes** per channel.
- **Data** lives in `data/db.json` (cases, reaction roles, temp channel ownership). Back it up if you care about history.

## Troubleshooting

| Problem | Fix |
|---|---|
| Commands don't appear | Run `npm run deploy`; check `CLIENT_ID`; global commands can take ~1 hour. |
| "I can't manage that role / member" | Move Sayuri's role higher in the role list. |
| Nothing shows in the log channel | `/setup view`; make sure Sayuri can View, Send Messages and Embed Links there. |
| Reaction roles ignore old messages | They work on any message, as long as the mapping exists and Sayuri's role is high enough. |
| `Invalid token` | Reset the token in the Developer Portal and update `.env`. |
