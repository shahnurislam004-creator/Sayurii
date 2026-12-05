const { PermissionsBitField } = require('discord.js');

/** [BanMembers, ManageRoles] -> "Ban Members, Manage Roles" */
function permissionNames(perms) {
  return new PermissionsBitField(perms)
    .toArray()
    .map((name) => name.replace(/([a-z])([A-Z])/g, '$1 $2'))
    .join(', ');
}

/**
 * Shared safety checks for moderation commands.
 * Returns an error string, or null if the target may be moderated.
 */
function checkTarget(interaction, user, member) {
  const { guild } = interaction;
  if (user.id === interaction.user.id) return "You can't do that to yourself.";
  if (user.id === interaction.client.user.id) return "I can't do that to myself.";
  if (user.id === guild.ownerId) return "You can't moderate the server owner.";
  if (
    member &&
    interaction.user.id !== guild.ownerId &&
    interaction.member.roles.highest.position <= member.roles.highest.position
  ) {
    return "That member's highest role is equal to or above yours.";
  }
  return null;
}

module.exports = { permissionNames, checkTarget };
