import {
  ChannelType,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder
} from "discord.js";
import { isValidMediaUrl, parseColorInput } from "../../utils/componentsV2.js";
import { getWelcomeConfig, setWelcomeConfig } from "../../utils/guildSettingsStore.js";
import { buildWelcomePayload } from "../../utils/welcomeService.js";

export default {
  data: new SlashCommandBuilder()
    .setName("welcome")
    .setDescription("Cấu hình chào mừng thành viên mới (Components V2) & Auto-Role.")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)

    .addSubcommand(sub =>
      sub
        .setName("set")
        .setDescription("Bật chào mừng thành viên mới & tự gắn Role.")
        .addChannelOption(option =>
          option
            .setName("channel")
            .setDescription("Kênh gửi tin nhắn chào mừng")
            .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
            .setRequired(true)
        )
        .addRoleOption(option =>
          option
            .setName("auto_role")
            .setDescription("Role tự động cấp cho thành viên mới (tùy chọn)")
            .setRequired(false)
        )
        .addStringOption(option =>
          option
            .setName("title")
            .setDescription("Tiêu đề thẻ chào mừng (tùy chọn)")
            .setMaxLength(200)
            .setRequired(false)
        )
        .addStringOption(option =>
          option
            .setName("message")
            .setDescription("Lời chào ({user}, {username}, {server}, {memberCount})")
            .setMaxLength(1500)
            .setRequired(false)
        )
        .addStringOption(option =>
          option
            .setName("color")
            .setDescription("Màu viền trái (#57F287, #FFFFFF, #5865F2...)")
            .setRequired(false)
        )
        .addStringOption(option =>
          option
            .setName("image")
            .setDescription("URL ảnh banner chào mừng (tùy chọn)")
            .setRequired(false)
        )
    )

    .addSubcommand(sub =>
      sub
        .setName("test")
        .setDescription("Gửi thử thẻ chào mừng hiện tại (chỉ mình bạn thấy).")
    )

    .addSubcommand(sub =>
      sub
        .setName("off")
        .setDescription("Tắt tin nhắn chào mừng & Auto-Role.")
    )

    .addSubcommand(sub =>
      sub
        .setName("status")
        .setDescription("Xem cấu hình Welcome & Auto-Role hiện tại.")
    ),

  async execute(interaction, client) {
    if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
      return interaction.reply({
        content: "❌ Bạn cần quyền **Manage Server** để cấu hình Welcome.",
        flags: MessageFlags.Ephemeral
      });
    }

    const sub = interaction.options.getSubcommand();
    const intentNotice = client.hasMemberIntent
      ? ""
      : "\n\n⚠️ **Lưu ý:** Bot chưa bật **Server Members Intent** trong Discord Developer Portal (Bot → Privileged Gateway Intents → bật `SERVER MEMBERS INTENT`) nên sự kiện thành viên mới vào sẽ chưa tự kích hoạt cho đến khi bạn bật và Restart bot.";

    if (sub === "set") {
      const channel = interaction.options.getChannel("channel");
      const autoRole = interaction.options.getRole("auto_role");
      const title = interaction.options.getString("title");
      const message = interaction.options.getString("message");
      const color = interaction.options.getString("color");
      const image = interaction.options.getString("image");

      const botMember = interaction.guild.members.me;
      const perms = botMember ? channel.permissionsFor(botMember) : null;
      if (!perms?.has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages])) {
        return interaction.reply({
          content: "❌ Bot cần quyền **View Channel** và **Send Messages** ở kênh đó.",
          flags: MessageFlags.Ephemeral
        });
      }

      try {
        if (color) parseColorInput(color);
        if (image && !isValidMediaUrl(image)) {
          throw new Error("URL `image` phải bắt đầu bằng `https://` hoặc `http://`.");
        }
        if (autoRole) {
          if (!botMember?.permissions.has(PermissionFlagsBits.ManageRoles)) {
            throw new Error("Bot cần quyền **Manage Roles** để tự cấp Auto-Role.");
          }
          if (autoRole.id === interaction.guildId || autoRole.managed) {
            throw new Error("Không thể dùng `@everyone` hoặc role hệ thống làm Auto-Role.");
          }
          if (autoRole.position >= botMember.roles.highest.position) {
            throw new Error(`Role **${autoRole.name}** cao hơn hoặc bằng role cao nhất của bot.`);
          }
        }
      } catch (error) {
        return interaction.reply({
          content: `❌ ${error.message}`,
          flags: MessageFlags.Ephemeral
        });
      }

      const current = getWelcomeConfig(interaction.guildId);
      setWelcomeConfig(interaction.guildId, {
        enabled: true,
        channelId: channel.id,
        autoRoleId: autoRole ? autoRole.id : null,
        title: title || current.title,
        message: message || current.message,
        color: color || current.color,
        image: image || current.image
      });

      return interaction.reply({
        content:
          `✅ Đã bật **Welcome** tại ${channel}.` +
          (autoRole ? `\n> 🎭 Auto-Role: ${autoRole}` : "") +
          intentNotice,
        flags: MessageFlags.Ephemeral
      });
    }

    if (sub === "test") {
      const cfg = getWelcomeConfig(interaction.guildId);
      const member =
        interaction.member ||
        (await interaction.guild.members.fetch(interaction.user.id).catch(() => null));

      if (!member) {
        return interaction.reply({
          content: "❌ Không lấy được thông tin thành viên để test.",
          flags: MessageFlags.Ephemeral
        });
      }

      const payload = buildWelcomePayload(member, cfg);
      payload.flags |= MessageFlags.Ephemeral;
      return interaction.reply(payload);
    }

    if (sub === "off") {
      setWelcomeConfig(interaction.guildId, { enabled: false, autoRoleId: null });
      return interaction.reply({
        content: "🔕 Đã tắt Welcome & Auto-Role cho server này.",
        flags: MessageFlags.Ephemeral
      });
    }

    const cfg = getWelcomeConfig(interaction.guildId);
    return interaction.reply({
      content:
        `👋 **TRẠNG THÁI WELCOME & AUTO-ROLE**\n` +
        `> Trạng thái: ${cfg.enabled ? "🟢 Đang bật" : "🔴 Đang tắt"}\n` +
        `> Kênh chào mừng: ${cfg.channelId ? `<#${cfg.channelId}>` : "Chưa cài"}\n` +
        `> Auto-Role: ${cfg.autoRoleId ? `<@&${cfg.autoRoleId}>` : "Không bật"}` +
        intentNotice,
      flags: MessageFlags.Ephemeral
    });
  }
};
