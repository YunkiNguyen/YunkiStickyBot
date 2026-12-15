import {
  AttachmentBuilder,
  ChannelType,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder
} from "discord.js";
import {
  buildRawJsonPayload,
  extractSpecFromMessage,
  isValidHttpUrl,
  isValidMediaUrl,
  parseColorInput
} from "../../utils/componentsV2.js";
import { isValidMessageId } from "../../utils/giveawayStore.js";
import {
  buildTextContentModal,
  checkChannelSendPermissions,
  checkPingPermissions,
  createModalSession
} from "../../handlers/messageStudio.js";

const TEXT_CHANNEL_TYPES = [
  ChannelType.GuildText,
  ChannelType.GuildAnnouncement,
  ChannelType.PublicThread,
  ChannelType.PrivateThread
];

export default {
  data: new SlashCommandBuilder()
    .setName("msg")
    .setDescription("Gửi & sửa tin nhắn Components V2 (Container, ảnh, nút, JSON).")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)

    .addSubcommand(sub =>
      sub
        .setName("send")
        .setDescription("Mở biểu mẫu gửi tin nhắn Container (hỗ trợ ảnh trên/giữa/dưới, nút link).")
        .addChannelOption(option =>
          option
            .setName("channel")
            .setDescription("Kênh gửi tin nhắn (mặc định là kênh hiện tại)")
            .addChannelTypes(...TEXT_CHANNEL_TYPES)
            .setRequired(false)
        )
        .addStringOption(option =>
          option
            .setName("color")
            .setDescription("Màu viền trái (#FFFFFF, #5865F2, white, cyan, pink...)")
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
            .setDescription("Vị trí ảnh trong Container (mặc định: middle)")
            .addChoices(
              { name: "Trên cùng (giống mẫu Ưu đãi)", value: "top" },
              { name: "Ở giữa (giống mẫu Bảng giá)", value: "middle" },
              { name: "Dưới cùng (giống mẫu Tuyển nhân viên)", value: "bottom" }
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
            .setDescription("URL ảnh thumbnail nhỏ bên phải tiêu đề (tùy chọn)")
            .setRequired(false)
        )
        .addStringOption(option =>
          option
            .setName("button_label")
            .setDescription("Chữ trên nút Link (vd: Mua hàng tại đây)")
            .setMaxLength(80)
            .setRequired(false)
        )
        .addStringOption(option =>
          option
            .setName("button_url")
            .setDescription("URL khi bấm nút Link (https://...)")
            .setRequired(false)
        )
        .addStringOption(option =>
          option
            .setName("button_emoji")
            .setDescription("Emoji của nút Link (vd: ✅ hoặc <:ten:id>)")
            .setRequired(false)
        )
        .addBooleanOption(option =>
          option
            .setName("footer_divider")
            .setDescription("Hiện đường kẻ ngang trước chân trang (mặc định: Không)")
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
        .setName("edit")
        .setDescription("Sửa tin nhắn Components V2 đã gửi của bot.")
        .addStringOption(option =>
          option
            .setName("message_id")
            .setDescription("ID tin nhắn cần sửa")
            .setRequired(true)
        )
        .addChannelOption(option =>
          option
            .setName("channel")
            .setDescription("Kênh chứa tin nhắn (mặc định là kênh hiện tại)")
            .addChannelTypes(...TEXT_CHANNEL_TYPES)
            .setRequired(false)
        )
        .addStringOption(option =>
          option
            .setName("color")
            .setDescription("Đổi màu viền trái (#FFFFFF, #5865F2... hoặc 'none' để xóa)")
            .setRequired(false)
        )
        .addStringOption(option =>
          option
            .setName("image")
            .setDescription("Đổi URL ảnh banner (hoặc 'none' để xóa ảnh)")
            .setRequired(false)
        )
        .addStringOption(option =>
          option
            .setName("image_position")
            .setDescription("Đổi vị trí ảnh")
            .addChoices(
              { name: "Trên cùng", value: "top" },
              { name: "Ở giữa", value: "middle" },
              { name: "Dưới cùng", value: "bottom" }
            )
            .setRequired(false)
        )
        .addBooleanOption(option =>
          option
            .setName("divider")
            .setDescription("Hiện đường kẻ sau tiêu đề")
            .setRequired(false)
        )
    )

    .addSubcommand(sub =>
      sub
        .setName("json")
        .setDescription("Gửi hoặc sửa tin nhắn từ JSON Components V2 / Embed.")
        .addChannelOption(option =>
          option
            .setName("channel")
            .setDescription("Kênh gửi tin nhắn (mặc định là kênh hiện tại)")
            .addChannelTypes(...TEXT_CHANNEL_TYPES)
            .setRequired(false)
        )
        .addStringOption(option =>
          option
            .setName("json_text")
            .setDescription("Dán chuỗi JSON payload hoặc Container JSON")
            .setRequired(false)
        )
        .addAttachmentOption(option =>
          option
            .setName("json_file")
            .setDescription("Hoặc upload file .json")
            .setRequired(false)
        )
        .addStringOption(option =>
          option
            .setName("message_id")
            .setDescription("Nếu muốn SỬA tin nhắn bot có sẵn thì điền ID ở đây")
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
        .setName("inspect")
        .setDescription("Xuất JSON của một tin nhắn bất kỳ trong kênh để tái sử dụng.")
        .addStringOption(option =>
          option
            .setName("message_id")
            .setDescription("ID tin nhắn cần lấy JSON")
            .setRequired(true)
        )
        .addChannelOption(option =>
          option
            .setName("channel")
            .setDescription("Kênh chứa tin nhắn (mặc định là kênh hiện tại)")
            .addChannelTypes(...TEXT_CHANNEL_TYPES)
            .setRequired(false)
        )
    ),

  async execute(interaction, client) {
    if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
      return interaction.reply({
        content: "❌ Bạn cần quyền **Manage Server** để dùng lệnh này.",
        flags: MessageFlags.Ephemeral
      });
    }

    const sub = interaction.options.getSubcommand();

    if (sub === "send") {
      const channel = interaction.options.getChannel("channel") || interaction.channel;
      const permError = checkChannelSendPermissions(channel, interaction.guild.members.me);
      if (permError) {
        return interaction.reply({ content: permError, flags: MessageFlags.Ephemeral });
      }

      const color = interaction.options.getString("color");
      const image = interaction.options.getString("image");
      const imagePosition = interaction.options.getString("image_position") || "middle";
      const divider = interaction.options.getBoolean("divider") ?? true;
      const thumbnail = interaction.options.getString("thumbnail");
      const buttonLabel = interaction.options.getString("button_label");
      const buttonUrl = interaction.options.getString("button_url");
      const buttonEmoji = interaction.options.getString("button_emoji");
      const footerDivider = interaction.options.getBoolean("footer_divider") ?? false;
      const allowPing = interaction.options.getBoolean("ping") ?? false;

      if (allowPing) {
        const pingError = checkPingPermissions(interaction, channel);
        if (pingError) {
          return interaction.reply({ content: pingError, flags: MessageFlags.Ephemeral });
        }
      }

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
          throw new Error("`button_url` phải là URL hợp lệ (`https://...` hoặc `http://...`).");
        }
      } catch (error) {
        return interaction.reply({
          content: `❌ ${error.message}`,
          flags: MessageFlags.Ephemeral
        });
      }

      const buttons =
        buttonLabel && buttonUrl
          ? [{ type: "link", label: buttonLabel, url: buttonUrl, emoji: buttonEmoji }]
          : [];

      const token = createModalSession(interaction.user.id, {
        channelId: channel.id,
        allowPing,
        spec: {
          color: color || null,
          image: image || null,
          imagePosition,
          divider,
          thumbnail: thumbnail || null,
          footerDivider,
          buttons
        }
      });

      const modal = buildTextContentModal({
        customId: `yunki:modal:quick:${token}`,
        modalTitle: `Gửi tin nhắn -> #${channel.name}`.slice(0, 45)
      });

      return interaction.showModal(modal);
    }

    if (sub === "edit") {
      const messageId = interaction.options.getString("message_id");
      const channel = interaction.options.getChannel("channel") || interaction.channel;

      if (!isValidMessageId(messageId)) {
        return interaction.reply({
          content: "❌ Message ID không hợp lệ.",
          flags: MessageFlags.Ephemeral
        });
      }

      const colorOpt = interaction.options.getString("color");
      const imageOpt = interaction.options.getString("image");
      const imagePositionOpt = interaction.options.getString("image_position");
      const dividerOpt = interaction.options.getBoolean("divider");

      try {
        if (colorOpt && colorOpt.toLowerCase() !== "none") parseColorInput(colorOpt);
        if (imageOpt && imageOpt.toLowerCase() !== "none" && !isValidMediaUrl(imageOpt)) {
          throw new Error("URL `image` không hợp lệ.");
        }
      } catch (error) {
        return interaction.reply({
          content: `❌ ${error.message}`,
          flags: MessageFlags.Ephemeral
        });
      }

      let message;
      try {
        message = await channel.messages.fetch(messageId);
      } catch {
        return interaction.reply({
          content: "❌ Không tìm thấy tin nhắn trong kênh đó.",
          flags: MessageFlags.Ephemeral
        });
      }

      if (message.author?.id !== client.user.id) {
        return interaction.reply({
          content: "❌ Bot chỉ có thể sửa tin nhắn do chính bot gửi.",
          flags: MessageFlags.Ephemeral
        });
      }

      const current = extractSpecFromMessage(message) || {
        color: null,
        title: "",
        content: message.content || "",
        footer: "",
        image: null,
        imagePosition: "middle",
        thumbnail: null,
        divider: true
      };

      const nextColor =
        colorOpt === null
          ? current.color
          : colorOpt.toLowerCase() === "none"
            ? null
            : colorOpt;

      const nextImage =
        imageOpt === null
          ? current.image
          : imageOpt.toLowerCase() === "none"
            ? null
            : imageOpt;

      const token = createModalSession(interaction.user.id, {
        channelId: channel.id,
        messageId: message.id,
        spec: {
          color: nextColor,
          image: nextImage,
          imagePosition: imagePositionOpt || current.imagePosition || "middle",
          divider: dividerOpt ?? current.divider ?? true,
          thumbnail: current.thumbnail || null
        }
      });

      const modal = buildTextContentModal({
        customId: `yunki:modal:edit:${token}`,
        modalTitle: "Sửa tin nhắn Components V2",
        titleValue: current.title,
        contentValue: current.content,
        footerValue: current.footer
      });

      return interaction.showModal(modal);
    }

    if (sub === "json") {
      await interaction.deferReply({ flags: MessageFlags.Ephemeral });

      const channel = interaction.options.getChannel("channel") || interaction.channel;
      const jsonText = interaction.options.getString("json_text");
      const jsonFile = interaction.options.getAttachment("json_file");
      const editMessageId = interaction.options.getString("message_id");
      const allowPing = interaction.options.getBoolean("ping") ?? false;

      if (!jsonText && !jsonFile) {
        return interaction.editReply({
          content: "❌ Hãy cung cấp `json_text` hoặc đính kèm `json_file`."
        });
      }

      if (editMessageId && !isValidMessageId(editMessageId)) {
        return interaction.editReply({ content: "❌ `message_id` không hợp lệ." });
      }

      const permError = checkChannelSendPermissions(channel, interaction.guild.members.me);
      if (permError) {
        return interaction.editReply({ content: permError });
      }

      if (allowPing && !editMessageId) {
        const pingError = checkPingPermissions(interaction, channel);
        if (pingError) {
          return interaction.editReply({ content: pingError });
        }
      }

      let rawJson = jsonText;
      if (!rawJson && jsonFile) {
        if (jsonFile.size > 256 * 1024) {
          return interaction.editReply({ content: "❌ File JSON tối đa 256 KB." });
        }
        const res = await fetch(jsonFile.url);
        if (!res.ok) {
          return interaction.editReply({ content: "❌ Không tải được file JSON đính kèm." });
        }
        rawJson = await res.text();
      }

      try {
        const payload = buildRawJsonPayload(rawJson, {
          isEdit: Boolean(editMessageId),
          allowPing
        });

        if (editMessageId) {
          const targetMsg = await channel.messages.fetch(editMessageId);
          if (targetMsg.author?.id !== client.user.id) {
            return interaction.editReply({
              content: "❌ Bot chỉ sửa được tin nhắn của chính bot."
            });
          }
          await targetMsg.edit(payload);
          return interaction.editReply({
            content: `✅ Đã cập nhật tin nhắn từ JSON.\n🔗 ${targetMsg.url}`
          });
        }

        const sent = await channel.send(payload);
        return interaction.editReply({
          content: `✅ Đã gửi tin nhắn từ JSON tại ${channel}.\n🔗 ${sent.url}`
        });
      } catch (error) {
        return interaction.editReply({
          content: `❌ JSON không hợp lệ hoặc Discord từ chối: ${error.message}`
        });
      }
    }

    if (sub === "inspect") {
      await interaction.deferReply({ flags: MessageFlags.Ephemeral });

      const messageId = interaction.options.getString("message_id");
      const channel = interaction.options.getChannel("channel") || interaction.channel;

      if (!isValidMessageId(messageId)) {
        return interaction.editReply({ content: "❌ Message ID không hợp lệ." });
      }

      try {
        const msg = await channel.messages.fetch(messageId);
        const data = {
          flags: msg.flags?.bitfield ?? 0,
          content: msg.content || undefined,
          embeds: msg.embeds?.length ? msg.embeds.map(e => e.toJSON()) : undefined,
          components: msg.components?.length
            ? msg.components.map(c => (typeof c.toJSON === "function" ? c.toJSON() : c))
            : undefined
        };

        const jsonBuffer = Buffer.from(JSON.stringify(data, null, 2), "utf8");
        const attachment = new AttachmentBuilder(jsonBuffer, {
          name: `message-${msg.id}.json`
        });

        return interaction.editReply({
          content: `📄 JSON của tin nhắn \`${msg.id}\`:`,
          files: [attachment]
        });
      } catch {
        return interaction.editReply({
          content: "❌ Không tìm thấy tin nhắn trong kênh đó."
        });
      }
    }
  }
};
