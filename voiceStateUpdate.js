const { Events } = require('discord.js');
const db = require('../database');
const { createTempChannel, handleLeave } = require('../utils/voice');

module.exports = {
  name: Events.VoiceStateUpdate,
  async execute(oldState, newState) {
    const member = newState.member ?? oldState.member;
    if (!member || oldState.channelId === newState.channelId) return; // mute/deafen/etc.

    // 1) Left or switched away from a channel -> cleanup / ownership handover
    if (oldState.channelId) await handleLeave(oldState, member);

    // 2) Joined the hub -> create a personal channel
    const hubId = db.guild(newState.guild.id).settings.hubChannelId;
    if (!member.user.bot && newState.channelId && hubId && newState.channelId === hubId) {
      await createTempChannel(newState);
    }
  },
};
