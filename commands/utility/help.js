import {
  ActionRowBuilder,
  ContainerBuilder,
  MessageFlags,
  PermissionFlagsBits,
  SeparatorBuilder,
  SeparatorSpacingSize,
  SlashCommandBuilder,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  TextDisplayBuilder
} from "discord.js";
import { brandFooter } from "../../config.js";

export const HELP_CATEGORIES = {
  overview: {
    id: "overview",
    label: "📚 Tổng quan tất cả lệnh",
    description: "Xem tóm tắt toàn bộ 28 lệnh của Yunki Bot",
    emoji: "📚",
    title: "## 📚 YUNKI BOT — BẢNG HƯỚNG DẪN LỆNH",
    body:
      "Chọn một nhóm bên dưới để xem **công dụng chi tiết từng lệnh & lệnh con**.\n\n" +
      "🖼️ **Tin nhắn, Panel & Lịch:** `/msg` `/panel` `/sticky` `/schedule`\n" +
      "🛡️ **Moderation & Log:** `/ban` `/unban` `/kick` `/timeout` `/untimeout` `/warn` `/unwarn` `/warnings` `/clear` `/lock` `/unlock` `/slowmode` `/modlog`\n" +
      "🎉 **Giveaway & Voice:** `/giveaway` `/join` `/leave`\n" +
      "🔧 **Tiện ích & Hệ thống:** `/ping` `/status` `/config` `/userinfo` `/serverinfo` `/help` `/backup` `/shutdown`"
  },

  messages: {
    id: "messages",
    label: "🖼️ Tin nhắn, Panel, Sticky & Lịch",
    description: "Chi tiết /msg, /panel, /sticky và /schedule",
    emoji: "🖼️",
    title: "## 🖼️ TIN NHẮN, PANEL, STICKY & LỊCH HẸN",
    body:
      "**`/msg`** — Gửi & sửa tin nhắn Components V2 (khung màu, ảnh, nút)\n" +
      "• `send`: Mở form nhập tiêu đề, nội dung (`---` để kẻ ngang), chân trang; hỗ trợ `image_file` (upload ảnh/GIF), `image_position` (`top`/`middle`/`bottom`), `color`, nút Link và `ping`.\n" +
      "• `preset`: Gửi nhanh mẫu có sẵn (Giáng Sinh 2026, Nội quy, Tuyển Staff, Sự kiện) kèm `mention`, `ping`, `image_file`.\n" +
      "• `edit`: Sửa lại tin nhắn Components V2 của bot.\n" +
      "• `json` / `inspect`: Gửi/sửa từ JSON hoặc xuất JSON của 1 tin nhắn.\n\n" +
      "**`/panel`** — Tạo Panel tương tác (Dropdown Menu, Self-Role, Thông báo)\n" +
      "• `create` / `edit-text` / `style`: Tạo và chỉnh giao diện Panel.\n" +
      "• `option-add` / `option-remove`: Thêm/xóa mục trong Dropdown Menu (mỗi mục có bảng thông tin riêng khi chọn).\n" +
      "• `button-add` / `button-clear`: Thêm nút **Link URL**, nút **Thông tin**, hoặc nút **Self-Role** (tự nhận/gỡ Role).\n" +
      "• `preview` / `send` / `list` / `export` / `delete`: Xem thử, đăng kênh, liệt kê, xuất JSON hoặc xóa Panel.\n\n" +
      "**`/sticky`** — Ghim tin nhắn luôn nằm cuối kênh\n" +
      "• `set` / `pause` / `remove` / `list`: Bật (dùng Panel hoặc soạn mới), tạm dừng, tắt hoặc xem danh sách Sticky.\n\n" +
      "**`/schedule`** — Hẹn giờ tự động đăng thông báo\n" +
      "• `create` / `list` / `cancel`: Lên lịch gửi Panel/tin nhắn sau `30s`–`90d`, xem hoặc hủy lịch."
  },

  moderation: {
    id: "moderation",
    label: "🛡️ Moderation & Mod-Log",
    description: "Chi tiết 13 lệnh kiểm duyệt thành viên & kênh",
    emoji: "🛡️",
    title: "## 🛡️ LỆNH KIỂM DUYỆT (MODERATION)",
    body:
      "**Quản lý thành viên:**\n" +
      "• `/ban` — Cấm thành viên khỏi server (ban được cả người đã rời server theo ID).\n" +
      "• `/unban` — Gỡ cấm một User ID.\n" +
      "• `/kick` — Đuổi thành viên ra khỏi server.\n" +
      "• `/timeout` — Tạm khóa mõm thành viên (1 phút đến 28 ngày).\n" +
      "• `/untimeout` — Gỡ timeout cho thành viên.\n" +
      "• `/warn` — Ghi cảnh cáo kèm lý do cho thành viên.\n" +
      "• `/unwarn` — Gỡ cảnh cáo mới nhất (`count`) hoặc toàn bộ (`all: True`).\n" +
      "• `/warnings` — Xem danh sách cảnh cáo của thành viên.\n\n" +
      "**Quản lý kênh & nhật ký:**\n" +
      "• `/clear` — Xóa hàng loạt 1–100 tin nhắn mới (trong 14 ngày).\n" +
      "• `/lock` — Khóa quyền gửi tin của `@everyone` ở kênh hiện tại.\n" +
      "• `/unlock` — Mở khóa kênh về đúng trạng thái trước khi `/lock`.\n" +
      "• `/slowmode` — Đặt độ trễ gửi tin nhắn (`0`–`21600` giây).\n" +
      "• `/modlog set | off | status` — Chọn kênh tự động lưu lịch sử kiểm duyệt."
  },

  giveaway: {
    id: "giveaway",
    label: "🎉 Giveaway & Voice 24/7",
    description: "Chi tiết /giveaway, /join và /leave",
    emoji: "🎉",
    title: "## 🎉 GIVEAWAY & 🔊 VOICE 24/7",
    body:
      "**`/giveaway`** — Hệ thống tổ chức Giveaway tự động\n" +
      "• `start`: Tạo Giveaway mới (`prize`, `duration` vd `10m`/`1h30m`/`7d`, `winners` 1–20, `channel`).\n" +
      "• `end`: Kết thúc sớm Giveaway theo `message_id` và công bố người thắng.\n" +
      "• `reroll`: Chọn lại người thắng mới (tự loại trừ người đã thắng trước đó).\n" +
      "• `list`: Xem tất cả Giveaway đang chạy trong server.\n" +
      "• `recover`: Khôi phục lại Giveaway nếu bị mất dữ liệu theo `message_id`.\n\n" +
      "**Voice treo 24/7:**\n" +
      "• `/join` — Cho bot vào kênh voice hiện tại (hoặc kênh chỉ định) và tự nối lại nếu rớt mạng/restart.\n" +
      "• `/leave` — Cho bot rời kênh voice và tắt tự động vào lại."
  },

  utility: {
    id: "utility",
    label: "🔧 Tiện ích & Hệ thống",
    description: "Chi tiết /ping, /status, /config, /userinfo, /serverinfo, /backup, /shutdown",
    emoji: "🔧",
    title: "## 🔧 TIỆN ÍCH & HỆ THỐNG",
    body:
      "**Dành cho mọi thành viên:**\n" +
      "• `/help` — Mở bảng hướng dẫn công dụng đầy đủ các lệnh.\n" +
      "• `/ping` — Kiểm tra độ trễ bot, API ping, uptime và RAM.\n" +
      "• `/status` — Xem nhanh trạng thái hệ thống (Ping, Uptime, RAM, Servers).\n" +
      "• `/config` — Xem thông tin cấu hình hiện tại của Yunki Bot.\n" +
      "• `/userinfo` — Xem thông tin tài khoản, ngày vào server và các Role của thành viên.\n" +
      "• `/serverinfo` — Xem thông tin tổng quan server (Owner, Members, Channels, Roles, Emojis).\n\n" +
      "**Dành riêng cho Bot Owner (`BOT_OWNER_ID`):**\n" +
      "• `/backup` — Xuất toàn bộ file dữ liệu `.json` (`panels`, `stickies`, `warnings`, `giveaways`, `schedules`...).\n" +
      "• `/shutdown` — Tắt bot an toàn và giải phóng process lock."
  }
};

export function buildHelpPayload(categoryId = "overview", { ephemeral = true } = {}) {
  const category = HELP_CATEGORIES[categoryId] ?? HELP_CATEGORIES.overview;

  const menu = new StringSelectMenuBuilder()
    .setCustomId("yunki:help:select")
    .setPlaceholder("Chọn nhóm lệnh để xem chi tiết...")
    .addOptions(
      Object.values(HELP_CATEGORIES).map(cat =>
        new StringSelectMenuOptionBuilder()
          .setLabel(cat.label)
          .setValue(cat.id)
          .setDescription(cat.description)
          .setEmoji(cat.emoji)
          .setDefault(cat.id === category.id)
      )
    );

  const container = new ContainerBuilder()
    .setAccentColor(0x5865f2)
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(category.title))
    .addSeparatorComponents(
      new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small)
    )
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(category.body))
    .addSeparatorComponents(
      new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small)
    )
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(`-# ${brandFooter()} • Tổng cộng 28 lệnh`)
    )
    .addActionRowComponents(new ActionRowBuilder().addComponents(menu));

  return {
    components: [container],
    flags: ephemeral
      ? MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
      : MessageFlags.IsComponentsV2
  };
}

export async function handleHelpSelect(interaction) {
  if (interaction.customId !== "yunki:help:select") return false;
  const selected = interaction.values?.[0] || "overview";
  const payload = buildHelpPayload(selected, { ephemeral: false });
  const { flags: _flags, ...updatePayload } = payload;
  await interaction.update(updatePayload);
  return true;
}

export default {
  data: new SlashCommandBuilder()
    .setName("help")
    .setDescription("Xem bảng hướng dẫn đầy đủ công dụng của tất cả lệnh Yunki Bot.")
    .addStringOption(option =>
      option
        .setName("category")
        .setDescription("Mở thẳng một nhóm lệnh cụ thể")
        .addChoices(
          ...Object.values(HELP_CATEGORIES).map(cat => ({
            name: cat.label,
            value: cat.id
          }))
        )
        .setRequired(false)
    )
    .addBooleanOption(option =>
      option
        .setName("public")
        .setDescription("Đăng công khai lên kênh cho mọi người cùng xem (cần quyền Manage Messages)")
        .setRequired(false)
    ),

  async execute(interaction) {
    const category = interaction.options.getString("category") || "overview";
    const isPublic = interaction.options.getBoolean("public") === true;

    if (
      isPublic &&
      interaction.guild &&
      !interaction.memberPermissions?.has(PermissionFlagsBits.ManageMessages)
    ) {
      return interaction.reply({
        content: "❌ Bạn cần quyền **Manage Messages** để đăng bảng `/help` công khai.",
        flags: MessageFlags.Ephemeral
      });
    }

    return interaction.reply(
      buildHelpPayload(category, { ephemeral: !isPublic })
    );
  }
};
