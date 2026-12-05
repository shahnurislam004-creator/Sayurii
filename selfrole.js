const {
  SlashCommandBuilder, PermissionFlagsBits: P, InteractionContextType, ChannelType, EmbedBuilder,
  ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags,
} = require('discord.js');
const db = require('../../database');
const { roleProblem } = require('../../utils/roles');

const EPHEMERAL = MessageFlags.Ephemeral;
const say = (i, content) => i.reply({ content, flags: EPHEMERAL });
const TEXT_TYPES = [ChannelType.GuildText, ChannelType.GuildAnnouncement];

const handlers = {
  async add(i) {
    const role = i.options.getRole('role', true);
    const problem = roleProblem(i.guild, role);
    if (problem) return say(i, `❌ **${role.name}** can't be self-assignable: ${problem}.`);
    const g = db.guild(i.guildId);
    if (g.selfRoles.includes(role.id)) return say(i, '❌ That role is already self-assignable.');
    if (g.selfRoles.length >= 25) return say(i, '❌ You can have at most 25 self-assignable roles.');
    g.selfRoles.push(role.id);
    db.save();
    return say(i, `✅ **${role.name}** is now self-assignable. Members can use \`/role toggle\` or a panel button.`);
  },

  async remove(i) {
    const role = i.options.getRole('role', true);
    const g = db.guild(i.guildId);
    if (!g.selfRoles.includes(role.id)) return say(i, '❌ That role is not in the self-assignable list.');
    g.selfRoles = g.selfRoles.filter((id) => id !== role.id);
    db.save();
    return say(i, `✅ **${role.name}** is no longer self-assignable. (Old panels will say it's unavailable.)`);
  },

  async panel(i) {
    const g = db.guild(i.guildId);
    // Drop roles that were deleted
    g.selfRoles = g.selfRoles.filter((id) => i.guild.roles.cache.has(id));
    db.save();
    if (!g.selfRoles.length) return say(i, '❌ Add some roles first with `/selfrole add`.');

    const channel = i.options.getChannel('channel') ?? i.channel;
    const title = i.options.getString('title') ?? 'Pick your roles';
    const description = i.options.getString('description') ?? 'Click a button to add or remove a role.';

    const roles = g.selfRoles.map((id) => i.guild.roles.cache.get(id));
    const rows = [];
    for (let n = 0; n < roles.length; n += 5) {
      rows.push(
        new ActionRowBuilder().addComponents(
          roles.slice(n, n + 5).map((r) =>
            new ButtonBuilder().setCustomId(`sayuri:selfrole:${r.id}`).setLabel(r.name.slice(0, 80)).setStyle(ButtonStyle.Secondary),
          ),
        ),
      );
    }
    const embed = new EmbedBuilder().setColor(0xf4a6c0).setTitle(title).setDescription(description);

    try {
      await channel.send({ embeds: [embed], components: rows });
    } catch (err) {
      return say(i, `❌ I couldn't post in ${channel}: \`${err.message}\``);
    }
    return say(i, `✅ Role panel posted in ${channel}.`);
  },
};

module.exports = {
  userPermissions: [P.ManageRoles],
  botPermissions: [P.ManageRoles],
  data: new SlashCommandBuilder()
    .setName('selfrole')
    .setDescription('Configure self-assignable roles')
    .setDefaultMemberPermissions(P.ManageRoles)
    .setContexts(InteractionContextType.Guild)
    .addSubcommand((s) =>
      s.setName('add').setDescription('Make a role self-assignable')
        .addRoleOption((o) => o.setName('role').setDescription('The role').setRequired(true)),
    )
    .addSubcommand((s) =>
      s.setName('remove').setDescription('Stop a role from being self-assignable')
        .addRoleOption((o) => o.setName('role').setDescription('The role').setRequired(true)),
    )
    .addSubcommand((s) =>
      s.setName('panel').setDescription('Post a button panel members can use to pick roles')
        .addStringOption((o) => o.setName('title').setDescription('Panel title').setMaxLength(200))
        .addStringOption((o) => o.setName('description').setDescription('Panel text').setMaxLength(1000))
        .addChannelOption((o) => o.setName('channel').setDescription('Where to post (default: here)').addChannelTypes(...TEXT_TYPES)),
    ),

  async execute(interaction) {
    return handlers[interaction.options.getSubcommand()](interaction);
  },
};
