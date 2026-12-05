const fs = require('node:fs');
const path = require('node:path');

/** Recursively loads every command module under src/commands. */
function loadCommands() {
  const root = path.join(__dirname, '..', 'commands');
  const commands = [];

  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.js')) {
        const command = require(full);
        if (command?.data && typeof command.execute === 'function') commands.push(command);
        else console.warn(`[loader] Skipping ${full}: missing "data" or "execute".`);
      }
    }
  };

  walk(root);
  return commands;
}

module.exports = { loadCommands };
