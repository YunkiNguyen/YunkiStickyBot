import {
  ChannelType,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder
} from "discord.js";
import {
  buildTicketPanelPayload,
  closeTicketChannel
} from "../../handlers/ticketHandler.js";
import {
  getTicketByChannel,
  getTicketConfig,
  setTicketConfig
} from "../../utils/ticketStore.js";

export default {
  data: new SlashCommandBuilder()
    .setName("ticket")
    .setDescription("Hệ thống Ticket hỗ trợ thành viên.")

    .addSubcommand(sub =>
      sub
        .setName("setup")
        .setDescription("Cấu hình Ticket cho server (chỉ Manage Server).")
        .addChannelOption(option =>
          option
            .setName("category")
            .setDescription("Danh mục (Category) chứa các kênh Ticket (tùy chọn)")
            .addChannelTypes(ChannelType.GuildCategory)
            .setRequired(false)
        )
        .addRoleOption(option =>
          option
            .setName("staff_role")
            .setDescription("Role Staff được phép xem & hỗ trợ Ticket (tùy chọn)")
            .setRequired(false)
        )
        .addChannelOption(option =>
          option
            .setName("log_channel")
            .setDescription("Kênh lưu log khi đóng Ticket (tùy chọn)")
            .addChannelTypes(ChannelType.GuildText)
            .setRequired(false)
        )
    )

    .addSubcommand(sub =>
      sub
        .setName("panel")
        .setDescription("Đăng bảng nút bấm 'Tạo Ticket Hỗ Trợ' lên kênh.")
        .addChannelOption(option =>
          option
            .setName("channel")
            .setDescription("Kênh đăng bảng Ticket (mặc định là kênh hiện tại)")
            .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
            .setRequired(false)
        )
        .addStringOption(option =>
          option
            .setName("title")
            .setDescription("Tiêu đề bảng Ticket (tùy chọn)")
            .setMaxLength(150)
            .setRequired(false)
        )
    )

    .addSubcommand(sub =>
      sub
        .setName("close")
        .setDescription("Đóng Ticket hiện tại.")
        .addStringOption(option =>
          option
            .setName("reason")
            .setDescription("Lý do đóng Ticket (tùy chọn)")
            .setMaxLength(200)
            .setRequired(false)
        )
    )

    .addSubcommand(sub =>
      sub
        .setName("add")
        .setDescription("Thêm một thành viên vào Ticket hiện tại.")
        .addUserOption(option =>
          option
            .setName("user")
            .setDescription("Thành viên muốn thêm")
            .setRequired(true)
        )
    )

    .addSubcommand(sub =>
      sub
        .setName("remove")
        .setDescription("Gỡ một thành viên khỏi Ticket hiện tại.")
        .addUserOption(option =>
          option
            .setName("user")
            .setDescription("Thành viên muốn gỡ")
            .setRequired(true)
        )
    )

    .addSubcommand(sub =>
      sub
        .setName("status")
        .setDescription("Xem cấu hình Ticket hiện tại.")
    )

    .addSubcommand(sub =>
      sub
        .setName("off")
        .setDescription("Tắt tính năng mở Ticket mới.")
    ),

  async execute(interaction) {
    const sub = interaction.options.getSubcommand();

    if (sub === "close") {
      const ticket = getTicketByChannel(interaction.guildId, interaction.channelId);
      if (!ticket) {
        return interaction.reply({
          content: "❌ Lệnh này chỉ dùng bên trong một kênh Ticket đang mở.",
          flags: MessageFlags.Ephemeral
        });
      }

      const cfg = getTicketConfig(interaction.guildId);
      const isOwner = ticket.ownerId === interaction.user.id;
      const isStaff =
        interaction.memberPermissions?.has(PermissionFlagsBits.ManageChannels) ||
        (cfg.staffRoleId && interaction.member?.roles?.cache?.has(cfg.staffRoleId));

      if (!isOwner && !isStaff) {
        return interaction.reply({
          content: "❌ Bạn không có quyền đóng Ticket này.",
          flags: MessageFlags.Ephemeral
        });
      }

      const reason = interaction.options.getString("reason");
      await interaction.reply({
        content: "🔒 Đang đóng Ticket và xóa kênh sau **3 giây**..."
      });

      await closeTicketChannel({
        guild: interaction.guild,
        channel: interaction.channel,
        closedBy: interaction.user,
        reason
      });
      return;
    }

    if (sub === "add" || sub === "remove") {
      const ticket = getTicketByChannel(interaction.guildId, interaction.channelId);
      if (!ticket) {
        return interaction.reply({
          content: "❌ Lệnh này chỉ dùng bên trong một kênh Ticket đang mở.",
          flags: MessageFlags.Ephemeral
        });
      }

      const cfg = getTicketConfig(interaction.guildId);
      const isStaff =
        interaction.memberPermissions?.has(PermissionFlagsBits.ManageChannels) ||
        (cfg.staffRoleId && interaction.member?.roles?.cache?.has(cfg.staffRoleId));

      if (!isStaff && ticket.ownerId !== interaction.user.id) {
        return interaction.reply({
          content: "❌ Bạn không có quyền chỉnh sửa thành viên trong Ticket này.",
          flags: MessageFlags.Ephemeral
        });
      }

      const user = interaction.options.getUser("user");
      if (sub === "add") {
        await interaction.channel.permissionOverwrites.edit(user.id, {
          ViewChannel: true,
          SendMessages: true,
          ReadMessageHistory: true,
          AttachFiles: true
        });
        return interaction.reply({ content: `✅ Đã thêm ${user} vào Ticket.` });
      }

      await interaction.channel.permissionOverwrites.delete(user.id).catch(() => {});
      return interaction.reply({ content: `➖ Đã gỡ ${user} khỏi Ticket.` });
    }

    if (sub === "status") {
      const cfg = getTicketConfig(interaction.guildId);
      return interaction.reply({
        content:
          `🎫 **TRẠNG THÁI TICKET**\n` +
          `> Trạng thái: ${cfg.enabled ? "🟢 Đang bật" : "🔴 Đang tắt"}\n` +
          `> Danh mục: ${cfg.categoryId ? `<#${cfg.categoryId}>` : "Không giới hạn"}\n` +
          `> Role Staff: ${cfg.staffRoleId ? `<@&${cfg.staffRoleId}>` : "Chưa cài"}\n` +
          `> Kênh log: ${cfg.logChannelId ? `<#${cfg.logChannelId}>` : "Không bật"}\n` +
          `> Đang mở: **${Object.keys(cfg.openTickets).length}** • Tổng đã tạo: **${cfg.counter}**`,
        flags: MessageFlags.Ephemeral
      });
    }

    if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
      return interaction.reply({
        content: "❌ Bạn cần quyền **Manage Server** để cấu hình Ticket.",
        flags: MessageFlags.Ephemeral
      });
    }

    if (sub === "setup") {
      const category = interaction.options.getChannel("category");
      const staffRole = interaction.options.getRole("staff_role");
      const logChannel = interaction.options.getChannel("log_channel");

      if (!interaction.guild.members.me?.permissions.has(PermissionFlagsBits.ManageChannels)) {
        return interaction.reply({
          content: "❌ Bot cần quyền **Manage Channels** để tạo kênh Ticket.",
          flags: MessageFlags.Ephemeral
        });
      }

      setTicketConfig(interaction.guildId, {
        enabled: true,
        categoryId: category ? category.id : null,
        staffRoleId: staffRole ? staffRole.id : null,
        logChannelId: logChannel ? logChannel.id : null
      });

      return interaction.reply({
        content:
          `✅ Đã bật **Ticket Hỗ Trợ**.` +
          (category ? `\n> Danh mục: **${category.name}**` : "") +
          (staffRole ? `\n> Role Staff: ${staffRole}` : "") +
          (logChannel ? `\n> Kênh log: ${logChannel}` : "") +
          "\n👉 Dùng `/ticket panel` để đăng bảng nút bấm mở Ticket.",
        flags: MessageFlags.Ephemeral
      });
    }

    if (sub === "panel") {
      const cfg = getTicketConfig(interaction.guildId);
      if (!cfg.enabled) {
        return interaction.reply({
          content: "❌ Hãy chạy `/ticket setup` trước khi đăng bảng Ticket.",
          flags: MessageFlags.Ephemeral
        });
      }

      const targetChannel = interaction.options.getChannel("channel") || interaction.channel;
      const customTitle = interaction.options.getString("title");

      const sent = await targetChannel.send(
        buildTicketPanelPayload(interaction.guildId, customTitle)
      );

      return interaction.reply({
        content: `✅ Đã đăng bảng Ticket tại ${targetChannel}.\n🔗 ${sent.url}`,
        flags: MessageFlags.Ephemeral
      });
    }

    if (sub === "off") {
      setTicketConfig(interaction.guildId, { enabled: false });
      return interaction.reply({
        content: "🔕 Đã tắt tính năng mở Ticket mới.",
        flags: MessageFlags.Ephemeral
      });
    }
  }
};
