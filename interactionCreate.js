const { Events } = require('discord.js');
const { safeReply, EPHEMERAL } = require('../utils/replies');
const { permissionNames } = require('../utils/permissions');
const { toggleSelfRole } = require('../utils/roles');

const SELFROLE_PREFIX = 'sayuri:selfrole:';
const cooldowns = new Map();

async function runCommand(interaction) {
  const command = interaction.client.commands.get(interaction.commandName);
  if (!command) return safeReply(interaction, '❌ Unknown command.');
  if (!interaction.inGuild() || !interaction.guild) return safeReply(interaction, '❌ Commands can only be used inside a server.');

  // Permission check for the user (enforced at runtime, not just by Discord's UI defaults)
  if (command.userPermissions?.length && !interaction.memberPermissions.has(command.userPermissions)) {
    return safeReply(interaction, `🚫 You need these permissions: **${permissionNames(command.userPermissions)}**.`);
  }

  // Permission check for the bot
  const me = interaction.guild.members.me ?? (await interaction.guild.members.fetchMe());
  if (command.botPermissions?.length && !me.permissions.has(command.botPermissions)) {
    return safeReply(interaction, `⚠️ I'm missing permissions: **${permissionNames(command.botPermissions)}**.`);
  }

  // Per-user cooldown (seconds)
  if (command.cooldown) {
    const key = `${interaction.commandName}:${interaction.user.id}`;
    const expires = cooldowns.get(key) ?? 0;
    const now = Date.now();
    if (now < expires) return safeReply(interaction, `⏳ Please wait **${Math.ceil((expires - now) / 1000)}s** before using this again.`);
    cooldowns.set(key, now + command.cooldown * 1000);
    setTimeout(() => cooldowns.delete(key), command.cooldown * 1000).unref();
  }

  await command.execute(interaction);
}

async function handleSelfRoleButton(interaction) {
  const roleId = interaction.customId.slice(SELFROLE_PREFIX.length);
  await interaction.deferReply({ flags: EPHEMERAL });
  const role = interaction.guild.roles.cache.get(roleId);
  if (!role) return interaction.editReply('❌ That role no longer exists.');
  return interaction.editReply(await toggleSelfRole(interaction, role));
}

module.exports = {
  name: Events.InteractionCreate,
  async execute(interaction) {
    try {
      if (interaction.isChatInputCommand()) await runCommand(interaction);
      else if (interaction.isButton() && interaction.customId.startsWith(SELFROLE_PREFIX)) await handleSelfRoleButton(interaction);
    } catch (err) {
      console.error(`[interaction] Error in "${interaction.commandName ?? interaction.customId}":`, err);
      await safeReply(interaction, '❌ Something went wrong. Please try again, and tell an admin if it keeps happening.');
    }
  },
};
