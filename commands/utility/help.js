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
    description: "Xem tóm tắt toàn bộ 35 lệnh của Yunki Bot",
    emoji: "📚",
    title: "## 📚 YUNKI BOT — BẢNG HƯỚNG DẪN LỆNH",
    body:
      "Chọn một nhóm bên dưới để xem **công dụng chi tiết từng lệnh & lệnh con**.\n\n" +
      "🖼️ **Tin nhắn, Panel & Cộng đồng:** `/msg` `/panel` `/sticky` `/schedule` `/confession` `/suggest` `/ticket`\n" +
      "🛡️ **Moderation & Log:** `/ban` `/unban` `/kick` `/timeout` `/untimeout` `/warn` `/unwarn` `/warnings` `/clear` `/lock` `/unlock` `/slowmode` `/modlog` `/autopunish`\n" +
      "🎉 **Giveaway & Voice:** `/giveaway` `/join` `/leave`\n" +
      "🔧 **Tiện ích & Hệ thống:** `/welcome` `/afk` `/avatar` `/ping` `/status` `/config` `/userinfo` `/serverinfo` `/help` `/backup` `/shutdown`"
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
      "• `button-add` / `button-clear`: Thêm nút **Link URL**, nút **Thông tin**, **Self-Role** hoặc **Mở Ticket**.\n" +
      "• `preview` / `send` / `list` / `export` / `delete`: Xem thử, đăng kênh, liệt kê, xuất JSON hoặc xóa Panel.\n\n" +
      "**`/sticky`** — Ghim tin nhắn luôn nằm cuối kênh (tự khôi phục nếu bị xóa)\n" +
      "• `set` / `pause` / `remove` / `list`: Bật (dùng Panel hoặc soạn mới), tạm dừng, tắt hoặc xem danh sách Sticky.\n\n" +
      "**`/schedule`** — Hẹn giờ tự động đăng thông báo\n" +
      "• `create` / `list` / `cancel`: Lên lịch gửi Panel/tin nhắn sau `30s`–`90d`, xem hoặc hủy lịch.\n\n" +
      "**`/confession`** — Hòm thư Confession & Góp ý ẩn danh\n" +
      "• `setup` / `panel` / `send` / `status` / `off`: Đăng nút gửi bài ẩn danh (có thả tim ❤️ & tự mở Thread).\n\n" +
      "**`/suggest`** & **`/ticket`** — Bình chọn góp ý & Hỗ trợ riêng\n" +
      "• `/suggest setup | send | status | off`: Gửi đề xuất có nút 👍/👎 và duyệt/từ chối.\n" +
      "• `/ticket setup | panel | add | remove | close | status | off`: Mở kênh hỗ trợ riêng cho thành viên."
  },

  moderation: {
    id: "moderation",
    label: "🛡️ Moderation, Mod-Log & Auto-Punish",
    description: "Chi tiết 14 lệnh kiểm duyệt, Mod-Log và Auto-Punish",
    emoji: "🛡️",
    title: "## 🛡️ LỆNH KIỂM DUYỆT (MODERATION)",
    body:
      "**Quản lý thành viên:**\n" +
      "• `/ban` / `/unban` — Cấm hoặc gỡ cấm thành viên (theo ID).\n" +
      "• `/kick` — Đuổi thành viên ra khỏi server.\n" +
      "• `/timeout` / `/untimeout` — Tạm khóa mõm hoặc gỡ timeout.\n" +
      "• `/warn` / `/unwarn` / `/warnings` — Cảnh cáo, gỡ hoặc xem cảnh cáo.\n" +
      "• `/autopunish preset | set-rule | remove-rule | off | status` — Tự động timeout/kick/ban khi đạt mốc `/warn`.\n\n" +
      "**Quản lý kênh & nhật ký:**\n" +
      "• `/clear` — Xóa hàng loạt 1–100 tin nhắn mới (trong 14 ngày).\n" +
      "• `/lock` / `/unlock` — Khóa hoặc mở khóa quyền gửi tin của `@everyone`.\n" +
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
      "**`/giveaway`** — Hệ thống tổ chức Giveaway bằng nút bấm\n" +
      "• `start`: Tạo Giveaway mới (`prize`, `duration`, `winners`, `channel`, `required_role` nếu muốn giới hạn Role tham gia).\n" +
      "• `end` / `reroll` / `list` / `recover`: Kết thúc sớm, quay lại người thắng mới, xem danh sách hoặc khôi phục Giveaway.\n\n" +
      "**Voice treo 24/7:**\n" +
      "• `/join` — Cho bot vào kênh voice hiện tại (hoặc kênh chỉ định) và tự nối lại nếu rớt mạng/restart.\n" +
      "• `/leave` — Cho bot rời kênh voice và tắt tự động vào lại."
  },

  utility: {
    id: "utility",
    label: "🔧 Tiện ích & Hệ thống",
    description: "Chi tiết /welcome, /afk, /avatar, /ping, /status, /backup, /shutdown",
    emoji: "🔧",
    title: "## 🔧 TIỆN ÍCH & HỆ THỐNG",
    body:
      "**Dành cho mọi thành viên:**\n" +
      "• `/help` — Mở bảng hướng dẫn công dụng đầy đủ các lệnh.\n" +
      "• `/welcome set | test | off | status` — Chào mừng thành viên mới (Components V2) & tự gắn Auto-Role.\n" +
      "• `/afk [reason]` — Báo bận; tự nhắc khi có người tag và tự tắt khi bạn nhắn lại.\n" +
      "• `/avatar [user]` — Xem và tải ảnh đại diện cỡ lớn.\n" +
      "• `/ping` / `/status` / `/config` — Kiểm tra độ trễ, uptime, RAM và cấu hình bot.\n" +
      "• `/userinfo` — Xem thông tin tài khoản, ngày vào server và các Role của thành viên.\n" +
      "• `/serverinfo` — Xem thông tin tổng quan server (Owner, Members, Channels, Roles, Emojis).\n\n" +
      "**Dành riêng cho Bot Owner (`BOT_OWNER_ID`):**\n" +
      "• `/backup now | auto | status | restore` — Sao lưu thủ công, bật Auto-Backup định kỳ và khôi phục dữ liệu từ file backup.\n" +
      "• `/shutdown` — Tắt bot an toàn và giải phóng process lock."
  },

  guides: {
    id: "guides",
    label: "📖 Hướng dẫn cài đặt & ví dụ nhanh",
    description: "Các bước dùng nhanh Confession, Welcome, Self-Role, Giveaway, Auto-Punish",
    emoji: "📖",
    title: "## 📖 HƯỚNG DẪN CÀI ĐẶT NHANH",
    body:
      "**1. Confession / Góp ý ẩn danh:**\n" +
      "`/confession setup channel:#confession log_channel:#cfs-log` → `/confession panel` để đăng nút bấm.\n\n" +
      "**2. Welcome + Auto-Role:**\n" +
      "`/welcome set channel:#welcome auto_role:@Member` → dùng `/welcome test` để xem thử *(nhớ bật Server Members Intent)*.\n\n" +
      "**3. Panel Self-Role & Dropdown:**\n" +
      "`/panel create id:role` → `/panel button-add panel:role label:Nhận Role type:role role:@TênRole` → `/panel send`.\n\n" +
      "**4. Giveaway nút bấm & giới hạn Role:**\n" +
      "`/giveaway start prize:Nitro duration:1d winners:1 required_role:@Member`\n\n" +
      "**5. Sticky, Mod-Log & Auto-Punish:**\n" +
      "`/sticky set` (ghim cuối kênh, tự gửi lại nếu bị xóa) • `/modlog set channel:#mod-log` • `/autopunish preset`.\n\n" +
      "**6. Ticket, Góp ý & Auto-Backup:**\n" +
      "`/ticket setup` → `/ticket panel` • `/suggest setup channel:#gop-y` • `/backup auto enabled:True interval:24h`"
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
      new TextDisplayBuilder().setContent(`-# ${brandFooter()} • Tổng cộng 35 lệnh`)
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
