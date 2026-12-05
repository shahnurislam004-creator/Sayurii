/**
 * Tiny JSON-file datastore (no native dependencies, works everywhere).
 * Writes are debounced and atomic (write to temp file, then rename).
 */
const fs = require('node:fs');
const path = require('node:path');

const DATA_DIR = path.join(__dirname, '..', 'data');
const FILE = path.join(DATA_DIR, 'db.json');

let data = { guilds: {}, tempChannels: {} };
let saveTimer = null;

function load() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(FILE)) return;
  try {
    const parsed = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    data = { guilds: parsed.guilds ?? {}, tempChannels: parsed.tempChannels ?? {} };
  } catch (err) {
    const backup = `${FILE}.corrupt-${Date.now()}`;
    fs.copyFileSync(FILE, backup);
    console.error(`[db] db.json was unreadable. Backed it up to ${backup} and started fresh.`, err);
  }
}

/** Write to disk immediately. */
function flush() {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  const tmp = `${FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, FILE);
}

/** Schedule a (debounced) write. */
function save() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      flush();
    } catch (err) {
      console.error('[db] Failed to save:', err);
    }
  }, 500);
}

/** Per-guild data with defaults filled in. */
function guild(guildId) {
  const g = (data.guilds[guildId] ??= {});
  g.settings ??= {}; // logChannelId, suggestionChannelId, hubChannelId
  g.caseCounter ??= 0;
  g.cases ??= [];
  g.reactionRoles ??= []; // { channelId, messageId, emojiKey, emojiDisplay, roleId }
  g.selfRoles ??= []; // role IDs
  g.suggestionCounter ??= 0;
  g.suggestions ??= {};
  return g;
}

// Temporary voice channels: channelId -> { guildId, ownerId, autoName, createdAt }
const getTemp = (channelId) => data.tempChannels[channelId] ?? null;
const allTemp = () => data.tempChannels;
function setTemp(channelId, info) {
  data.tempChannels[channelId] = info;
  save();
}
function deleteTemp(channelId) {
  if (data.tempChannels[channelId]) {
    delete data.tempChannels[channelId];
    save();
  }
}

load();

module.exports = { guild, getTemp, allTemp, setTemp, deleteTemp, save, flush };
