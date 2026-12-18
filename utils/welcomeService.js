import { PermissionFlagsBits } from "discord.js";
import { brandFooter } from "../config.js";
import { buildContainerPayload } from "./componentsV2.js";
import { getWelcomeConfig } from "./guildSettingsStore.js";

export function formatWelcomeText(template, member) {
  const guild = member.guild;
  return String(template || "")
    .replaceAll("{user}", `<@${member.id}>`)
    .replaceAll("{username}", member.user?.username || member.displayName || "Member")
    .replaceAll("{server}", guild?.name || "Server")
    .replaceAll("{memberCount}", String(guild?.memberCount ?? ""));
}

export function buildWelcomePayload(member, cfg = getWelcomeConfig(member.guild.id)) {
  const avatarUrl = member.user?.displayAvatarURL?.({ size: 256, extension: "png" }) || null;

  return buildContainerPayload({
    color: cfg.color || "#57F287",
    title: formatWelcomeText(cfg.title, member),
    thumbnail: avatarUrl,
    divider: true,
    content: formatWelcomeText(cfg.message, member),
    image: cfg.image || null,
    imagePosition: "bottom",
    footer: `-# ${brandFooter()}`
  });
}

export async function handleGuildMemberWelcome(member) {
  if (!member?.guild || member.user?.bot) return;

  const cfg = getWelcomeConfig(member.guild.id);
  const botMember = member.guild.members.me;

  // 1. Tự gắn Auto-Role nếu có cấu hình
  if (cfg.autoRoleId && botMember?.permissions.has(PermissionFlagsBits.ManageRoles)) {
    try {
      const role =
        member.guild.roles.cache.get(cfg.autoRoleId) ||
        (await member.guild.roles.fetch(cfg.autoRoleId).catch(() => null));

      if (
        role &&
        role.id !== member.guild.id &&
        !role.managed &&
        role.position < botMember.roles.highest.position
      ) {
        await member.roles.add(role, "Welcome Auto-Role");
      }
    } catch (error) {
      console.warn(`[AUTO-ROLE ERROR] Guild ${member.guild.id}:`, error?.message || error);
    }
  }

  // 2. Gửi thẻ chào mừng Components V2
  if (!cfg.enabled || !cfg.channelId) return;

  try {
    const channel =
      member.guild.channels.cache.get(cfg.channelId) ||
      (await member.guild.channels.fetch(cfg.channelId).catch(() => null));

    if (!channel || !channel.isTextBased()) return;

    const perms = botMember ? channel.permissionsFor(botMember) : null;
    if (!perms?.has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages])) {
      return;
    }

    const payload = buildWelcomePayload(member, cfg);
    await channel.send(payload);
  } catch (error) {
    console.warn(`[WELCOME ERROR] Guild ${member.guild.id}:`, error?.message || error);
  }
}
