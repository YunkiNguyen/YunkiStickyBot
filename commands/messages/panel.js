import {
  AttachmentBuilder,
  ChannelType,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder
} from "discord.js";
import {
  buildContainerPayload,
  isValidHttpUrl,
  isValidMediaUrl,
  MAX_ROW_BUTTONS,
  parseColorInput,
  parseEmojiInput
} from "../../utils/componentsV2.js";
import {
  deletePanel,
  getPanel,
  listPanels,
  normalizePanelId,
  savePanel
} from "../../utils/panelStore.js";
import {
  buildResponseContentModal,
  buildTextContentModal,
  checkChannelSendPermissions,
  checkPingPermissions,
  createModalSession,
  syncPostedPanel
} from "../../handlers/messageStudio.js";

const TEXT_CHANNEL_TYPES = [
  ChannelType.GuildText,
  ChannelType.GuildAnnouncement,
  ChannelType.PublicThread,
  ChannelType.PrivateThread
];

function slugValue(raw) {
  return String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9_-]/g, "")
    .slice(0, 64);
}

export default {
  data: new SlashCommandBuilder()
    .setName("panel")
    .setDescription("Tạo Panel tin nhắn tương tác (Menu chọn, Nút bấm, Bảng giá, Thông báo).")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)

    .addSubcommand(sub =>
      sub
        .setName("create")
        .setDescription("Tạo hoặc cập nhật cấu trúc Panel mới (mở form nhập chữ).")
        .addStringOption(option =>
          option
            .setName("id")
            .setDescription("Mã Panel (vd: bang-gia, tuyen-nv, uu-dai)")
            .setMaxLength(32)
            .setRequired(true)
        )
        .addStringOption(option =>
          option
            .setName("color")
            .setDescription("Màu viền trái (#FFFFFF, #5865F2, white, cyan...)")
            .setRequired(false)
        )
        .addStringOption(option =>
          option
            .setName("image")
            .setDescription("URL ảnh banner (https://...)")
            .setRequired(false)
        )
        .addStringOption(option =>
          option
            .setName("image_position")
            .setDescription("Vị trí ảnh (top = trên cùng, middle = giữa, bottom = dưới cùng)")
            .addChoices(
              { name: "Trên cùng (giống ảnh Ưu đãi)", value: "top" },
              { name: "Ở giữa (giống ảnh Bảng giá)", value: "middle" },
              { name: "Dưới cùng (giống ảnh Tuyển nhân viên)", value: "bottom" }
            )
            .setRequired(false)
        )
        .addBooleanOption(option =>
          option
            .setName("divider")
            .setDescription("Hiện đường kẻ ngang sau tiêu đề (mặc định: Có)")
            .setRequired(false)
        )
        .addStringOption(option =>
          option
            .setName("thumbnail")
            .setDescription("URL ảnh nhỏ bên phải tiêu đề (tùy chọn)")
            .setRequired(false)
        )
        .addStringOption(option =>
          option
            .setName("select_placeholder")
            .setDescription("Chữ gợi ý trên Menu chọn (vd: Chọn gì chọn nhanh đi ><)")
            .setMaxLength(150)
            .setRequired(false)
        )
        .addStringOption(option =>
          option
            .setName("button_label")
            .setDescription("Nút Link nhanh (vd: Mua hàng tại đây)")
            .setMaxLength(80)
            .setRequired(false)
        )
        .addStringOption(option =>
          option
            .setName("button_url")
            .setDescription("URL cho nút Link nhanh (https://...)")
            .setRequired(false)
        )
        .addStringOption(option =>
          option
            .setName("button_emoji")
            .setDescription("Emoji cho nút Link (vd: ✅ hoặc <:ten:id>)")
            .setRequired(false)
        )
        .addBooleanOption(option =>
          option
            .setName("footer_divider")
            .setDescription("Hiện đường kẻ ngang trước chân trang")
            .setRequired(false)
        )
    )

    .addSubcommand(sub =>
      sub
        .setName("edit-text")
        .setDescription("Sửa tiêu đề, nội dung, chân trang của Panel đã lưu.")
        .addStringOption(option =>
          option
            .setName("panel")
            .setDescription("Chọn Panel cần sửa")
            .setAutocomplete(true)
            .setRequired(true)
        )
    )

    .addSubcommand(sub =>
      sub
        .setName("style")
        .setDescription("Đổi màu, ảnh, vị trí ảnh, placeholder menu của Panel.")
        .addStringOption(option =>
          option
            .setName("panel")
            .setDescription("Chọn Panel")
            .setAutocomplete(true)
            .setRequired(true)
        )
        .addStringOption(option =>
          option
            .setName("color")
            .setDescription("Màu mới (#FFFFFF... hoặc 'none' để xóa)")
            .setRequired(false)
        )
        .addStringOption(option =>
          option
            .setName("image")
            .setDescription("URL ảnh banner mới (hoặc 'none' để xóa ảnh)")
            .setRequired(false)
        )
        .addStringOption(option =>
          option
            .setName("image_position")
            .setDescription("Vị trí ảnh")
            .addChoices(
              { name: "Trên cùng", value: "top" },
              { name: "Ở giữa", value: "middle" },
              { name: "Dưới cùng", value: "bottom" }
            )
            .setRequired(false)
        )
        .addStringOption(option =>
          option
            .setName("thumbnail")
            .setDescription("URL thumbnail mới (hoặc 'none' để xóa)")
            .setRequired(false)
        )
        .addBooleanOption(option =>
          option
            .setName("divider")
            .setDescription("Hiện đường kẻ sau tiêu đề")
            .setRequired(false)
        )
        .addBooleanOption(option =>
          option
            .setName("footer_divider")
            .setDescription("Hiện đường kẻ trước chân trang")
            .setRequired(false)
        )
        .addStringOption(option =>
          option
            .setName("select_placeholder")
            .setDescription("Chữ gợi ý trên Menu chọn")
            .setMaxLength(150)
            .setRequired(false)
        )
    )

    .addSubcommand(sub =>
      sub
        .setName("option-add")
        .setDescription("Thêm / sửa một mục trong Dropdown Menu (khi chọn sẽ hiện bảng giá/info).")
        .addStringOption(option =>
          option
            .setName("panel")
            .setDescription("Chọn Panel")
            .setAutocomplete(true)
            .setRequired(true)
        )
        .addStringOption(option =>
          option
            .setName("label")
            .setDescription("Tên hiển thị trong menu (vd: Nitro & Boost)")
            .setMaxLength(100)
            .setRequired(true)
        )
        .addStringOption(option =>
          option
            .setName("value")
            .setDescription("Mã định danh mục (để trống sẽ tự tạo từ label)")
            .setMaxLength(64)
            .setRequired(false)
        )
        .addStringOption(option =>
          option
            .setName("description")
            .setDescription("Mô tả ngắn dưới tên mục trong menu")
            .setMaxLength(100)
            .setRequired(false)
        )
        .addStringOption(option =>
          option
            .setName("emoji")
            .setDescription("Emoji của mục (vd: 💎 hoặc <:ten:id>)")
            .setRequired(false)
        )
        .addStringOption(option =>
          option
            .setName("response_color")
            .setDescription("Màu khung phản hồi (mặc định dùng màu của Panel)")
            .setRequired(false)
        )
    )

    .addSubcommand(sub =>
      sub
        .setName("option-remove")
        .setDescription("Xóa một mục khỏi Dropdown Menu của Panel.")
        .addStringOption(option =>
          option
            .setName("panel")
            .setDescription("Chọn Panel")
            .setAutocomplete(true)
            .setRequired(true)
        )
        .addStringOption(option =>
          option
            .setName("value")
            .setDescription("Mã mục cần xóa")
            .setAutocomplete(true)
            .setRequired(true)
        )
    )

    .addSubcommand(sub =>
      sub
        .setName("button-add")
        .setDescription("Thêm nút Link, nút Thông tin, hoặc nút Tự nhận Role vào Panel (tối đa 5 nút).")
        .addStringOption(option =>
          option
            .setName("panel")
            .setDescription("Chọn Panel")
            .setAutocomplete(true)
            .setRequired(true)
        )
        .addStringOption(option =>
          option
            .setName("label")
            .setDescription("Chữ trên nút (vd: Nhận Role Thông Báo)")
            .setMaxLength(80)
            .setRequired(true)
        )
        .addStringOption(option =>
          option
            .setName("type")
            .setDescription("Loại nút: link, info (hiện thông tin), role (Self-Role), hoặc ticket (mở Ticket)")
            .addChoices(
              { name: "Link URL (mở liên kết)", value: "link" },
              { name: "Thông tin tương tác (hiện tin nhắn riêng)", value: "info" },
              { name: "Tự nhận / gỡ Role (Self-Role)", value: "role" },
              { name: "Mở Ticket Hỗ Trợ", value: "ticket" }
            )
            .setRequired(true)
        )
        .addStringOption(option =>
          option
            .setName("url")
            .setDescription("URL (bắt buộc nếu chọn Link URL)")
            .setRequired(false)
        )
        .addRoleOption(option =>
          option
            .setName("role")
            .setDescription("Role muốn cấp/gỡ (bắt buộc nếu chọn Tự nhận / gỡ Role)")
            .setRequired(false)
        )
        .addStringOption(option =>
          option
            .setName("emoji")
            .setDescription("Emoji của nút (vd: ✅ hoặc <:ten:id>)")
            .setRequired(false)
        )
        .addStringOption(option =>
          option
            .setName("style")
            .setDescription("Màu nút (áp dụng cho nút Thông tin hoặc Self-Role)")
            .addChoices(
              { name: "Xám (Secondary)", value: "secondary" },
              { name: "Xanh dương (Primary)", value: "primary" },
              { name: "Xanh lá (Success)", value: "success" },
              { name: "Đỏ (Danger)", value: "danger" }
            )
            .setRequired(false)
        )
    )

    .addSubcommand(sub =>
      sub
        .setName("button-clear")
        .setDescription("Xóa toàn bộ nút bấm khỏi Panel.")
        .addStringOption(option =>
          option
            .setName("panel")
            .setDescription("Chọn Panel")
            .setAutocomplete(true)
            .setRequired(true)
        )
    )

    .addSubcommand(sub =>
      sub
        .setName("send")
        .setDescription("Đăng Panel lên kênh (hoặc cập nhật tin nhắn đang đăng).")
        .addStringOption(option =>
          option
            .setName("panel")
            .setDescription("Chọn Panel")
            .setAutocomplete(true)
            .setRequired(true)
        )
        .addChannelOption(option =>
          option
            .setName("channel")
            .setDescription("Kênh muốn đăng (mặc định là kênh hiện tại)")
            .addChannelTypes(...TEXT_CHANNEL_TYPES)
            .setRequired(false)
        )
        .addBooleanOption(option =>
          option
            .setName("repost")
            .setDescription("Đăng tin nhắn mới thay vì sửa tin nhắn cũ (mặc định: Không)")
            .setRequired(false)
        )
        .addBooleanOption(option =>
          option
            .setName("ping")
            .setDescription("Cho phép @everyone / @here / @Role nổ chuông thật (mặc định: Không)")
            .setRequired(false)
        )
    )

    .addSubcommand(sub =>
      sub
        .setName("preview")
        .setDescription("Xem thử Panel (chỉ mình bạn thấy) trước khi đăng.")
        .addStringOption(option =>
          option
            .setName("panel")
            .setDescription("Chọn Panel")
            .setAutocomplete(true)
            .setRequired(true)
        )
    )

    .addSubcommand(sub =>
      sub
        .setName("list")
        .setDescription("Xem danh sách các Panel đã lưu trong server.")
    )

    .addSubcommand(sub =>
      sub
        .setName("export")
        .setDescription("Xuất JSON Components V2 của Panel thành file .json.")
        .addStringOption(option =>
          option
            .setName("panel")
            .setDescription("Chọn Panel")
            .setAutocomplete(true)
            .setRequired(true)
        )
    )

    .addSubcommand(sub =>
      sub
        .setName("delete")
        .setDescription("Xóa một Panel đã lưu.")
        .addStringOption(option =>
          option
            .setName("panel")
            .setDescription("Chọn Panel")
            .setAutocomplete(true)
            .setRequired(true)
        )
    ),

  async autocomplete(interaction) {
    const focused = interaction.options.getFocused(true);

    if (focused.name === "panel") {
      const q = String(focused.value || "").toLowerCase();
      const panels = listPanels(interaction.guildId)
        .filter(
          p =>
            p.id.includes(q) ||
            String(p.title || "").toLowerCase().includes(q)
        )
        .slice(0, 25)
        .map(p => ({
          name: `${p.id}${p.title ? ` — ${String(p.title).replace(/[#*_`]/g, "").slice(0, 50)}` : ""}`,
          value: p.id
        }));

      return interaction.respond(panels);
    }

    if (focused.name === "value") {
      const panelId = interaction.options.getString("panel");
      const panel = getPanel(interaction.guildId, panelId);
      const q = String(focused.value || "").toLowerCase();
      const opts = (panel?.select?.options || [])
        .filter(
          o =>
            o.value.toLowerCase().includes(q) ||
            o.label.toLowerCase().includes(q)
        )
        .slice(0, 25)
        .map(o => ({
          name: `${o.label} (${o.value})`.slice(0, 100),
          value: o.value
        }));

      return interaction.respond(opts);
    }

    return interaction.respond([]);
  },

  async execute(interaction, client) {
    if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
      return interaction.reply({
        content: "❌ Bạn cần quyền **Manage Server** để dùng lệnh này.",
        flags: MessageFlags.Ephemeral
      });
    }

    const sub = interaction.options.getSubcommand();

    if (sub === "create") {
      const rawId = interaction.options.getString("id");
      const panelId = normalizePanelId(rawId);

      if (!panelId) {
        return interaction.reply({
          content: "❌ Mã Panel không hợp lệ (dùng chữ không dấu, số, `-` hoặc `_`).",
          flags: MessageFlags.Ephemeral
        });
      }

      const color = interaction.options.getString("color");
      const image = interaction.options.getString("image");
      const imagePosition = interaction.options.getString("image_position") || "middle";
      const divider = interaction.options.getBoolean("divider") ?? true;
      const thumbnail = interaction.options.getString("thumbnail");
      const selectPlaceholder = interaction.options.getString("select_placeholder");
      const buttonLabel = interaction.options.getString("button_label");
      const buttonUrl = interaction.options.getString("button_url");
      const buttonEmoji = interaction.options.getString("button_emoji");
      const footerDivider = interaction.options.getBoolean("footer_divider") ?? false;

      try {
        if (color) parseColorInput(color);
        if (image && !isValidMediaUrl(image)) {
          throw new Error("URL `image` phải bắt đầu bằng `https://` hoặc `http://`.");
        }
        if (thumbnail && !isValidMediaUrl(thumbnail)) {
          throw new Error("URL `thumbnail` phải bắt đầu bằng `https://` hoặc `http://`.");
        }
        if ((buttonLabel && !buttonUrl) || (!buttonLabel && buttonUrl)) {
          throw new Error("Cần nhập cả `button_label` và `button_url` khi thêm nút Link.");
        }
        if (buttonUrl && !isValidHttpUrl(buttonUrl)) {
          throw new Error("`button_url` phải bắt đầu bằng `https://` hoặc `http://`.");
        }
        if (buttonEmoji) parseEmojiInput(buttonEmoji);
      } catch (error) {
        return interaction.reply({
          content: `❌ ${error.message}`,
          flags: MessageFlags.Ephemeral
        });
      }

      const existing = getPanel(interaction.guildId, panelId);
      const buttons =
        buttonLabel && buttonUrl
          ? [{ type: "link", label: buttonLabel, url: buttonUrl, emoji: buttonEmoji || null }]
          : existing?.buttons;

      const select = selectPlaceholder
        ? {
            placeholder: selectPlaceholder,
            options: existing?.select?.options || []
          }
        : existing?.select;

      const token = createModalSession(interaction.user.id, {
        guildId: interaction.guildId,
        panelId,
        spec: {
          color: color ?? existing?.color ?? null,
          image: image ?? existing?.image ?? null,
          imagePosition: imagePosition || existing?.imagePosition || "middle",
          divider,
          thumbnail: thumbnail ?? existing?.thumbnail ?? null,
          footerDivider,
          buttons,
          select
        }
      });

      const modal = buildTextContentModal({
        customId: `yunki:modal:panel_create:${token}`,
        modalTitle: `Panel: ${panelId}`.slice(0, 45),
        titleValue: existing?.title || "",
        contentValue: existing?.content || "",
        footerValue: existing?.footer || ""
      });

      return interaction.showModal(modal);
    }

    if (sub === "edit-text") {
      const panelId = interaction.options.getString("panel");
      const panel = getPanel(interaction.guildId, panelId);
      if (!panel) {
        return interaction.reply({
          content: `❌ Không tìm thấy Panel \`${panelId}\`.`,
          flags: MessageFlags.Ephemeral
        });
      }

      const token = createModalSession(interaction.user.id, {
        guildId: interaction.guildId,
        panelId: panel.id
      });

      const modal = buildTextContentModal({
        customId: `yunki:modal:panel_text:${token}`,
        modalTitle: `Sửa chữ: ${panel.id}`.slice(0, 45),
        titleValue: panel.title || "",
        contentValue: panel.content || "",
        footerValue: panel.footer || ""
      });

      return interaction.showModal(modal);
    }

    if (sub === "option-add") {
      const panelId = interaction.options.getString("panel");
      const panel = getPanel(interaction.guildId, panelId);
      if (!panel) {
        return interaction.reply({
          content: `❌ Không tìm thấy Panel \`${panelId}\`.`,
          flags: MessageFlags.Ephemeral
        });
      }

      const label = interaction.options.getString("label").trim();
      const rawValue = interaction.options.getString("value");
      const value = slugValue(rawValue || label) || `opt_${Date.now()}`;
      const description = interaction.options.getString("description");
      const emoji = interaction.options.getString("emoji");
      const responseColor = interaction.options.getString("response_color");

      try {
        if (responseColor) parseColorInput(responseColor);
        if (emoji) parseEmojiInput(emoji);
      } catch (error) {
        return interaction.reply({
          content: `❌ ${error.message}`,
          flags: MessageFlags.Ephemeral
        });
      }

      const existingOpt = panel.select?.options?.find(o => o.value === value);

      const token = createModalSession(interaction.user.id, {
        guildId: interaction.guildId,
        panelId: panel.id,
        optionMeta: {
          label,
          value,
          description: description || null,
          emoji: emoji || null,
          responseColor: responseColor || null
        }
      });

      const modal = buildResponseContentModal({
        customId: `yunki:modal:option:${token}`,
        modalTitle: `Mục: ${label}`.slice(0, 45),
        titleValue: existingOpt?.responseTitle || `### ${label}`,
        bodyValue: existingOpt?.responseBody || "",
        imageValue: existingOpt?.responseImage || ""
      });

      return interaction.showModal(modal);
    }

    if (sub === "button-add") {
      const panelId = interaction.options.getString("panel");
      const panel = getPanel(interaction.guildId, panelId);
      if (!panel) {
        return interaction.reply({
          content: `❌ Không tìm thấy Panel \`${panelId}\`.`,
          flags: MessageFlags.Ephemeral
        });
      }

      const existingButtons = Array.isArray(panel.buttons) ? panel.buttons : [];
      if (existingButtons.length >= MAX_ROW_BUTTONS) {
        return interaction.reply({
          content: `❌ Panel đã có tối đa ${MAX_ROW_BUTTONS} nút. Hãy dùng \`/panel button-clear\` nếu muốn làm lại.`,
          flags: MessageFlags.Ephemeral
        });
      }

      const label = interaction.options.getString("label").trim();
      const type = interaction.options.getString("type");
      const url = interaction.options.getString("url");
      const role = interaction.options.getRole("role");
      const emoji = interaction.options.getString("emoji");
      const style = interaction.options.getString("style") || "secondary";

      try {
        if (emoji) parseEmojiInput(emoji);
        if (type === "link" && !isValidHttpUrl(url)) {
          throw new Error("Nút loại Link URL bắt buộc phải nhập `url` hợp lệ (`https://...`).");
        }
        if (type === "role") {
          const botMember = interaction.guild.members.me;
          if (!botMember?.permissions.has(PermissionFlagsBits.ManageRoles)) {
            throw new Error("Bot cần quyền **Manage Roles** để dùng nút Self-Role.");
          }
          if (!role) {
            throw new Error("Nút loại Tự nhận / gỡ Role bắt buộc phải chọn `role`.");
          }
          if (role.id === interaction.guildId || role.managed) {
            throw new Error("Không thể dùng `@everyone` hoặc role hệ thống/bot.");
          }
          if (role.position >= botMember.roles.highest.position) {
            throw new Error(`Role **${role.name}** cao hơn hoặc bằng role cao nhất của bot.`);
          }
        }
      } catch (error) {
        return interaction.reply({
          content: `❌ ${error.message}`,
          flags: MessageFlags.Ephemeral
        });
      }

      if (type === "link") {
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        const updated = {
          ...panel,
          buttons: [
            ...existingButtons,
            { type: "link", label, url: url.trim(), emoji: emoji || null }
          ]
        };

        const saved = savePanel(interaction.guildId, panel.id, updated);
        const syncResult = await syncPostedPanel(client, saved);

        return interaction.editReply({
          content:
            `✅ Đã thêm nút Link **${label}** vào Panel \`${saved.id}\`.` +
            (syncResult.synced ? "\n🔄 Tin nhắn đang đăng đã được cập nhật." : "")
        });
      }

      if (type === "role") {
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        const buttonId = `role_${role.id}`;
        const updated = {
          ...panel,
          buttons: [
            ...existingButtons,
            {
              type: "role",
              id: buttonId,
              roleId: role.id,
              label,
              style,
              emoji: emoji || null
            }
          ]
        };

        const saved = savePanel(interaction.guildId, panel.id, updated);
        const syncResult = await syncPostedPanel(client, saved);

        return interaction.editReply({
          content:
            `✅ Đã thêm nút Self-Role **${label}** (${role}) vào Panel \`${saved.id}\`.` +
            (syncResult.synced ? "\n🔄 Tin nhắn đang đăng đã được cập nhật." : "")
        });
      }

      if (type === "ticket") {
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        const buttonId = `ticket_${Date.now().toString(36)}`;
        const updated = {
          ...panel,
          buttons: [
            ...existingButtons,
            {
              type: "ticket",
              id: buttonId,
              label,
              style: style || "success",
              emoji: emoji || "🎫"
            }
          ]
        };

        const saved = savePanel(interaction.guildId, panel.id, updated);
        const syncResult = await syncPostedPanel(client, saved);

        return interaction.editReply({
          content:
            `✅ Đã thêm nút **Mở Ticket (${label})** vào Panel \`${saved.id}\`.\n` +
            "⚠️ Đảm bảo bạn đã chạy `/ticket setup` để bật hệ thống Ticket." +
            (syncResult.synced ? "\n🔄 Tin nhắn đang đăng đã được cập nhật." : "")
        });
      }

      const buttonId = `${slugValue(label).slice(0, 16) || "btn"}_${Date.now().toString(36)}`;
      const token = createModalSession(interaction.user.id, {
        guildId: interaction.guildId,
        panelId: panel.id,
        buttonMeta: {
          type: "info",
          id: buttonId,
          label,
          style,
          emoji: emoji || null
        }
      });

      const modal = buildResponseContentModal({
        customId: `yunki:modal:button:${token}`,
        modalTitle: `Nút: ${label}`.slice(0, 45),
        titleValue: `### ${label}`
      });

      return interaction.showModal(modal);
    }

    // Các subcommand còn lại đều không mở Modal -> deferReply an toàn
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    if (sub === "style") {
      const panelId = interaction.options.getString("panel");
      const panel = getPanel(interaction.guildId, panelId);
      if (!panel) {
        return interaction.editReply({ content: `❌ Không tìm thấy Panel \`${panelId}\`.` });
      }

      const colorOpt = interaction.options.getString("color");
      const imageOpt = interaction.options.getString("image");
      const imagePositionOpt = interaction.options.getString("image_position");
      const thumbnailOpt = interaction.options.getString("thumbnail");
      const dividerOpt = interaction.options.getBoolean("divider");
      const footerDividerOpt = interaction.options.getBoolean("footer_divider");
      const placeholderOpt = interaction.options.getString("select_placeholder");

      try {
        if (colorOpt && colorOpt.toLowerCase() !== "none") parseColorInput(colorOpt);
        if (imageOpt && imageOpt.toLowerCase() !== "none" && !isValidMediaUrl(imageOpt)) {
          throw new Error("URL `image` không hợp lệ.");
        }
        if (thumbnailOpt && thumbnailOpt.toLowerCase() !== "none" && !isValidMediaUrl(thumbnailOpt)) {
          throw new Error("URL `thumbnail` không hợp lệ.");
        }
      } catch (error) {
        return interaction.editReply({ content: `❌ ${error.message}` });
      }

      const updated = {
        ...panel,
        color:
          colorOpt === null
            ? panel.color
            : colorOpt.toLowerCase() === "none"
              ? null
              : colorOpt,
        image:
          imageOpt === null
            ? panel.image
            : imageOpt.toLowerCase() === "none"
              ? null
              : imageOpt,
        imagePosition: imagePositionOpt || panel.imagePosition || "middle",
        thumbnail:
          thumbnailOpt === null
            ? panel.thumbnail
            : thumbnailOpt.toLowerCase() === "none"
              ? null
              : thumbnailOpt,
        divider: dividerOpt ?? panel.divider ?? true,
        footerDivider: footerDividerOpt ?? panel.footerDivider ?? false,
        select: placeholderOpt
          ? {
              placeholder: placeholderOpt,
              options: panel.select?.options || []
            }
          : panel.select
      };

      try {
        buildContainerPayload(updated, { guildId: interaction.guildId, panelId: panel.id });
      } catch (error) {
        return interaction.editReply({ content: `❌ ${error.message}` });
      }

      const saved = savePanel(interaction.guildId, panel.id, updated);
      const syncResult = await syncPostedPanel(client, saved);

      return interaction.editReply({
        content:
          `✅ Đã cập nhật giao diện Panel \`${saved.id}\`.` +
          (syncResult.synced ? "\n🔄 Tin nhắn đang đăng đã được cập nhật." : "")
      });
    }

    if (sub === "option-remove") {
      const panelId = interaction.options.getString("panel");
      const value = interaction.options.getString("value");
      const panel = getPanel(interaction.guildId, panelId);

      if (!panel) {
        return interaction.editReply({ content: `❌ Không tìm thấy Panel \`${panelId}\`.` });
      }

      const options = panel.select?.options || [];
      const filtered = options.filter(o => o.value !== value);

      if (filtered.length === options.length) {
        return interaction.editReply({
          content: `❌ Không tìm thấy mục \`${value}\` trong Panel \`${panelId}\`.`
        });
      }

      const saved = savePanel(interaction.guildId, panel.id, {
        ...panel,
        select: {
          ...panel.select,
          options: filtered
        }
      });

      const syncResult = await syncPostedPanel(client, saved);
      return interaction.editReply({
        content:
          `✅ Đã xóa mục \`${value}\` khỏi Panel \`${saved.id}\`.` +
          (syncResult.synced ? "\n🔄 Menu trên kênh đã được cập nhật." : "")
      });
    }

    if (sub === "button-clear") {
      const panelId = interaction.options.getString("panel");
      const panel = getPanel(interaction.guildId, panelId);
      if (!panel) {
        return interaction.editReply({ content: `❌ Không tìm thấy Panel \`${panelId}\`.` });
      }

      const saved = savePanel(interaction.guildId, panel.id, {
        ...panel,
        buttons: []
      });
      const syncResult = await syncPostedPanel(client, saved);

      return interaction.editReply({
        content:
          `✅ Đã xóa toàn bộ nút khỏi Panel \`${saved.id}\`.` +
          (syncResult.synced ? "\n🔄 Tin nhắn đang đăng đã được cập nhật." : "")
      });
    }

    if (sub === "send") {
      const panelId = interaction.options.getString("panel");
      const targetChannel = interaction.options.getChannel("channel") || interaction.channel;
      const repost = interaction.options.getBoolean("repost") ?? false;
      const allowPing = interaction.options.getBoolean("ping") ?? false;

      const panel = getPanel(interaction.guildId, panelId);
      if (!panel) {
        return interaction.editReply({ content: `❌ Không tìm thấy Panel \`${panelId}\`.` });
      }

      const permError = checkChannelSendPermissions(targetChannel, interaction.guild.members.me);
      if (permError) {
        return interaction.editReply({ content: permError });
      }

      if (allowPing) {
        const pingError = checkPingPermissions(interaction, targetChannel);
        if (pingError) {
          return interaction.editReply({ content: pingError });
        }
      }

      // Nếu đã đăng ở đúng kênh đó và không chọn repost -> sửa trực tiếp tin nhắn cũ
      if (
        !repost &&
        panel.postedChannelId === targetChannel.id &&
        panel.postedMessageId
      ) {
        const syncResult = await syncPostedPanel(client, panel);
        if (syncResult.synced) {
          return interaction.editReply({
            content: `🔄 Đã cập nhật Panel \`${panel.id}\` tại ${targetChannel}.`
          });
        }
      }

      try {
        const payload = buildContainerPayload(panel, {
          guildId: interaction.guildId,
          panelId: panel.id,
          allowPing
        });
        const sent = await targetChannel.send(payload);

        savePanel(interaction.guildId, panel.id, {
          ...panel,
          postedChannelId: targetChannel.id,
          postedMessageId: sent.id
        });

        return interaction.editReply({
          content: `✅ Đã đăng Panel \`${panel.id}\` tại ${targetChannel}.\n🔗 ${sent.url}`
        });
      } catch (error) {
        return interaction.editReply({
          content: `❌ Không thể đăng Panel: ${error.message}`
        });
      }
    }

    if (sub === "preview") {
      const panelId = interaction.options.getString("panel");
      const panel = getPanel(interaction.guildId, panelId);
      if (!panel) {
        return interaction.editReply({ content: `❌ Không tìm thấy Panel \`${panelId}\`.` });
      }

      try {
        const payload = buildContainerPayload(panel, {
          guildId: interaction.guildId,
          panelId: panel.id,
          ephemeral: true
        });
        return interaction.editReply(payload);
      } catch (error) {
        return interaction.editReply({ content: `❌ ${error.message}` });
      }
    }

    if (sub === "list") {
      const panels = listPanels(interaction.guildId);
      if (panels.length === 0) {
        return interaction.editReply({
          content: "📭 Server chưa có Panel nào. Hãy dùng `/panel create` để tạo."
        });
      }

      const lines = panels.slice(0, 20).map((p, idx) => {
        const optCount = p.select?.options?.length ?? 0;
        const btnCount = p.buttons?.length ?? 0;
        const posted = p.postedChannelId ? `<#${p.postedChannelId}>` : "Chưa đăng";
        return (
          `**${idx + 1}. \`${p.id}\`**\n` +
          `> Kênh: ${posted} • Nút: **${btnCount}** • Menu: **${optCount}** mục`
        );
      });

      return interaction.editReply({
        content: `📋 **DANH SÁCH PANEL (${panels.length})**\n\n${lines.join("\n\n")}`.slice(0, 2000)
      });
    }

    if (sub === "export") {
      const panelId = interaction.options.getString("panel");
      const panel = getPanel(interaction.guildId, panelId);
      if (!panel) {
        return interaction.editReply({ content: `❌ Không tìm thấy Panel \`${panelId}\`.` });
      }

      const payload = buildContainerPayload(panel, {
        guildId: interaction.guildId,
        panelId: panel.id
      });
      const exported = {
        flags: payload.flags,
        components: payload.components.map(c => c.toJSON())
      };

      const attachment = new AttachmentBuilder(
        Buffer.from(JSON.stringify(exported, null, 2), "utf8"),
        { name: `panel-${panel.id}.json` }
      );

      return interaction.editReply({
        content: `📦 JSON Components V2 của Panel \`${panel.id}\` (có thể dùng với \`/msg json\`):`,
        files: [attachment]
      });
    }

    if (sub === "delete") {
      const panelId = interaction.options.getString("panel");
      const ok = deletePanel(interaction.guildId, panelId);
      return interaction.editReply({
        content: ok
          ? `🗑️ Đã xóa Panel \`${panelId}\`.`
          : `❌ Không tìm thấy Panel \`${panelId}\`.`
      });
    }
  }
};
