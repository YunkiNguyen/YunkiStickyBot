import crypto from "crypto";
import {
  ActionRowBuilder,
  AttachmentBuilder,
  MessageFlags,
  ModalBuilder,
  PermissionFlagsBits,
  TextInputBuilder,
  TextInputStyle
} from "discord.js";
import { buildContainerPayload } from "../utils/componentsV2.js";
import { replyEphemeral } from "../utils/interaction.js";
import { getPanel, savePanel } from "../utils/panelStore.js";
import { repostStickyInChannel, syncStickiesForPanel } from "../utils/stickyService.js";
import { setSticky } from "../utils/stickyStore.js";
import { scheduleDispatch } from "../utils/scheduleService.js";
import { setSchedule } from "../utils/scheduleStore.js";

const SESSION_TTL_MS = 15 * 60 * 1000;
const MAX_SESSIONS = 500;
const modalSessions = new Map();

function pruneSessions() {
  const now = Date.now();
  for (const [token, session] of modalSessions) {
    if (now - session.createdAt > SESSION_TTL_MS) {
      modalSessions.delete(token);
    }
  }
  while (modalSessions.size > MAX_SESSIONS) {
    const oldest = modalSessions.keys().next().value;
    if (!oldest) break;
    modalSessions.delete(oldest);
  }
}

export function createModalSession(userId, data) {
  pruneSessions();
  const token = crypto.randomBytes(6).toString("hex");
  modalSessions.set(token, {
    userId,
    data,
    createdAt: Date.now()
  });
  return token;
}

function consumeModalSession(token, userId) {
  const session = modalSessions.get(token);
  if (!session) return null;
  if (session.userId !== userId) return null;
  modalSessions.delete(token);

  if (Date.now() - session.createdAt > SESSION_TTL_MS) {
    return null;
  }

  return session.data;
}

export function checkChannelSendPermissions(channel, botMember) {
  if (!channel || !channel.isTextBased()) {
    return "❌ Kênh không hợp lệ (chỉ hỗ trợ kênh văn bản).";
  }

  const perms = botMember ? channel.permissionsFor(botMember) : null;
  const sendPerm = channel.isThread?.()
    ? PermissionFlagsBits.SendMessagesInThreads
    : PermissionFlagsBits.SendMessages;

  if (!perms?.has([PermissionFlagsBits.ViewChannel, sendPerm])) {
    return "❌ Bot cần quyền **View Channel** và **Send Messages** ở kênh đó.";
  }

  return null;
}

export function checkPingPermissions(interaction, channel) {
  if (!interaction.memberPermissions?.has(PermissionFlagsBits.MentionEveryone)) {
    return "❌ Bạn cần quyền **Mention Everyone** để bật `ping: true`.";
  }

  const me = interaction.guild?.members?.me;
  const perms = me ? channel?.permissionsFor(me) : null;
  if (!perms?.has(PermissionFlagsBits.MentionEveryone)) {
    return "❌ Bot cần quyền **Mention @everyone, @here, and All Roles** ở kênh đó để ping thật.";
  }

  return null;
}

export function buildTextContentModal({
  customId,
  modalTitle = "Soạn tin nhắn Components V2",
  titleValue = "",
  contentValue = "",
  footerValue = "",
  contentRequired = false
}) {
  const modal = new ModalBuilder()
    .setCustomId(customId)
    .setTitle(String(modalTitle).slice(0, 45));

  const titleInput = new TextInputBuilder()
    .setCustomId("title")
    .setLabel("Tiêu đề (tùy chọn, hỗ trợ Markdown/Emoji)")
    .setStyle(TextInputStyle.Short)
    .setMaxLength(256)
    .setRequired(false)
    .setPlaceholder("Ví dụ: ### 🛒 BẢNG GIÁ YUNKI STORE");

  if (titleValue) {
    titleInput.setValue(String(titleValue).slice(0, 256));
  }

  const contentInput = new TextInputBuilder()
    .setCustomId("content")
    .setLabel("Nội dung chính (dùng --- để thêm gạch ngang)")
    .setStyle(TextInputStyle.Paragraph)
    .setMaxLength(3800)
    .setRequired(contentRequired)
    .setPlaceholder("• Dòng 1...\n• Dòng 2...\n---\nĐoạn 2 sau đường kẻ ngang");

  if (contentValue) {
    contentInput.setValue(String(contentValue).slice(0, 3800));
  }

  const footerInput = new TextInputBuilder()
    .setCustomId("footer")
    .setLabel("Chân trang / Link (tùy chọn)")
    .setStyle(TextInputStyle.Short)
    .setMaxLength(300)
    .setRequired(false)
    .setPlaceholder("Ví dụ: YUNKI STORE - https://discord.gg/your-server");

  if (footerValue) {
    footerInput.setValue(String(footerValue).slice(0, 300));
  }

  modal.addComponents(
    new ActionRowBuilder().addComponents(titleInput),
    new ActionRowBuilder().addComponents(contentInput),
    new ActionRowBuilder().addComponents(footerInput)
  );

  return modal;
}

export function buildPlainTextModal({
  customId,
  modalTitle = "Gửi tin nhắn văn bản",
  contentRequired = true
}) {
  const modal = new ModalBuilder()
    .setCustomId(customId)
    .setTitle(String(modalTitle).slice(0, 45));

  const contentInput = new TextInputBuilder()
    .setCustomId("content")
    .setLabel("Nội dung tin nhắn (hỗ trợ Markdown & xuống dòng)")
    .setStyle(TextInputStyle.Paragraph)
    .setMaxLength(2000)
    .setRequired(contentRequired)
    .setPlaceholder("Nhập nội dung tin nhắn thường của bot...");

  modal.addComponents(new ActionRowBuilder().addComponents(contentInput));
  return modal;
}

export function buildPlainTextPayload({
  content = "",
  imageUrl = null,
  attachment = null,
  replyToId = null,
  allowPing = false
}) {
  const baseText = String(content ?? "");
  const link = imageUrl ? String(imageUrl).trim() : "";
  const hiddenLink = link ? `[\u200B](${link})` : "";
  const text = hiddenLink
    ? (baseText.trim() ? `${baseText} ${hiddenLink}` : hiddenLink)
    : baseText;

  if (!text.trim() && !attachment) {
    throw new Error("Cần nhập nội dung tin nhắn, link ảnh hoặc đính kèm ảnh.");
  }
  if (text.length > 2000) {
    throw new Error("Tin nhắn văn bản thường (kèm link ảnh) tối đa 2000 ký tự.");
  }

  const payload = {
    allowedMentions: allowPing
      ? { parse: ["everyone", "users", "roles"] }
      : { parse: [] }
  };

  if (text) {
    payload.content = text;
  }

  if (attachment) {
    const fileSource = attachment.buffer || attachment.url;
    payload.files = [
      new AttachmentBuilder(fileSource, {
        name: attachment.name
      })
    ];
  }

  if (replyToId) {
    payload.reply = {
      messageReference: replyToId,
      failIfNotExists: false
    };
  }

  return payload;
}

export function buildResponseContentModal({
  customId,
  modalTitle = "Nội dung khi bấm vào mục",
  titleValue = "",
  bodyValue = "",
  imageValue = ""
}) {
  const modal = new ModalBuilder()
    .setCustomId(customId)
    .setTitle(String(modalTitle).slice(0, 45));

  const titleInput = new TextInputBuilder()
    .setCustomId("response_title")
    .setLabel("Tiêu đề phản hồi (tùy chọn)")
    .setStyle(TextInputStyle.Short)
    .setMaxLength(256)
    .setRequired(false)
    .setPlaceholder("Ví dụ: 💎 BẢNG GIÁ NITRO");

  if (titleValue) {
    titleInput.setValue(String(titleValue).slice(0, 256));
  }

  const bodyInput = new TextInputBuilder()
    .setCustomId("response_body")
    .setLabel("Nội dung phản hồi (hỗ trợ Markdown & ---)")
    .setStyle(TextInputStyle.Paragraph)
    .setMaxLength(3800)
    .setRequired(true)
    .setPlaceholder("• Gói 1 tháng: ...\n• Bảo hành full...\n• Tạo ticket để mua!");

  if (bodyValue) {
    bodyInput.setValue(String(bodyValue).slice(0, 3800));
  }

  const imageInput = new TextInputBuilder()
    .setCustomId("response_image")
    .setLabel("URL ảnh minh họa phản hồi (tùy chọn)")
    .setStyle(TextInputStyle.Short)
    .setMaxLength(500)
    .setRequired(false)
    .setPlaceholder("https://...");

  if (imageValue) {
    imageInput.setValue(String(imageValue).slice(0, 500));
  }

  modal.addComponents(
    new ActionRowBuilder().addComponents(titleInput),
    new ActionRowBuilder().addComponents(bodyInput),
    new ActionRowBuilder().addComponents(imageInput)
  );

  return modal;
}

export async function syncPostedPanel(client, panel) {
  let synced = false;
  let reason = "not_posted";

  if (panel?.postedChannelId && panel?.postedMessageId) {
    try {
      const channel = await client.channels.fetch(panel.postedChannelId);
      if (!channel || !channel.isTextBased()) {
        reason = "channel_missing";
      } else {
        const message = await channel.messages.fetch(panel.postedMessageId);
        const payload = buildContainerPayload(panel, {
          guildId: panel.guildId,
          panelId: panel.id,
          isEdit: true
        });

        await message.edit(payload);
        synced = true;
        reason = "ok";
      }
    } catch (error) {
      console.warn(`[PANEL SYNC] Không thể cập nhật message ${panel.postedMessageId}:`, error?.message || error);
      reason = "edit_failed";
    }
  }

  const stickySynced = await syncStickiesForPanel(client, panel?.guildId, panel?.id);
  return { synced: synced || stickySynced > 0, reason, stickySynced };
}

export async function handleMessageStudioSelect(interaction) {
  if (!interaction.customId?.startsWith("yunki:panel:select:")) return false;

  const parts = interaction.customId.split(":");
  const guildId = parts[3];
  const panelId = parts.slice(4).join(":");

  const panel = getPanel(guildId, panelId);
  if (!panel) {
    await replyEphemeral(interaction, "❌ Panel này không còn tồn tại hoặc đã bị xóa.");
    return true;
  }

  const selectedValue = interaction.values?.[0];
  const option = panel.select?.options?.find(opt => opt.value === selectedValue);

  if (!option) {
    await replyEphemeral(interaction, "❌ Mục bạn chọn hiện không còn trong menu.");
    return true;
  }

  try {
    const payload = buildContainerPayload(
      {
        color: option.responseColor || panel.color,
        title: option.responseTitle || `### ${option.label}`,
        divider: true,
        content: option.responseBody || option.description || "Chưa có nội dung chi tiết.",
        image: option.responseImage || null,
        imagePosition: "bottom",
        footer: panel.footer || ""
      },
      { ephemeral: true }
    );

    await interaction.reply(payload);
  } catch (error) {
    console.error("[PANEL SELECT ERROR]", error);
    await replyEphemeral(interaction, `❌ Không thể hiển thị nội dung: ${error.message}`);
  }

  return true;
}

export async function handleMessageStudioButton(interaction) {
  if (!interaction.customId?.startsWith("yunki:panel:btn:")) return false;

  const parts = interaction.customId.split(":");
  const guildId = parts[3];
  const panelId = parts[4];
  const buttonId = parts.slice(5).join(":");

  const panel = getPanel(guildId, panelId);
  if (!panel) {
    await replyEphemeral(interaction, "❌ Panel này không còn tồn tại hoặc đã bị xóa.");
    return true;
  }

  const button = panel.buttons?.find(btn => btn.id === buttonId);
  if (!button) {
    await replyEphemeral(interaction, "❌ Nút này hiện không còn cấu hình.");
    return true;
  }

  if (button.type === "role" && button.roleId) {
    const guild = interaction.guild;
    const member = interaction.member;
    const botMember = guild?.members?.me;

    if (!guild || !member) {
      await replyEphemeral(interaction, "❌ Nút nhận Role chỉ dùng được trong server.");
      return true;
    }

    if (!botMember?.permissions.has(PermissionFlagsBits.ManageRoles)) {
      await replyEphemeral(interaction, "❌ Bot đang thiếu quyền **Manage Roles**.");
      return true;
    }

    const role =
      guild.roles.cache.get(button.roleId) ||
      (await guild.roles.fetch(button.roleId).catch(() => null));

    if (!role || role.id === guild.id || role.managed) {
      await replyEphemeral(interaction, "❌ Role này không còn tồn tại hoặc không thể gán tự động.");
      return true;
    }

    if (role.position >= botMember.roles.highest.position) {
      await replyEphemeral(
        interaction,
        `❌ Role **${role.name}** đang cao hơn hoặc bằng role cao nhất của bot.`
      );
      return true;
    }

    try {
      const hasRole = member.roles?.cache?.has(role.id);
      if (hasRole) {
        await member.roles.remove(role, `Self-role panel: ${panel.id}`);
        await replyEphemeral(interaction, `➖ Đã gỡ role **${role.name}** khỏi bạn.`);
      } else {
        await member.roles.add(role, `Self-role panel: ${panel.id}`);
        await replyEphemeral(interaction, `✅ Đã thêm role **${role.name}** cho bạn.`);
      }
    } catch (error) {
      console.error("[SELF ROLE ERROR]", error);
      await replyEphemeral(interaction, "❌ Không thể thay đổi role, vui lòng thử lại sau.");
    }

    return true;
  }

  try {
    const payload = buildContainerPayload(
      {
        color: button.responseColor || panel.color,
        title: button.responseTitle || `### ${button.label}`,
        divider: true,
        content: button.responseBody || "Chưa có nội dung chi tiết.",
        image: button.responseImage || null,
        imagePosition: "bottom"
      },
      { ephemeral: true }
    );

    await interaction.reply(payload);
  } catch (error) {
    console.error("[PANEL BUTTON ERROR]", error);
    await replyEphemeral(interaction, `❌ Không thể hiển thị nội dung: ${error.message}`);
  }

  return true;
}

export async function handleMessageStudioModal(interaction, client) {
  if (!interaction.customId?.startsWith("yunki:modal:")) return false;

  const parts = interaction.customId.split(":");
  const kind = parts[2];
  const token = parts[3];

  const session = consumeModalSession(token, interaction.user.id);
  if (!session) {
    await replyEphemeral(
      interaction,
      "⌛ Phiên nhập liệu đã hết hạn (15 phút). Vui lòng chạy lại lệnh."
    );
    return true;
  }

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  try {
    if (kind === "text") {
      const content = interaction.fields.getTextInputValue("content");

      const channel = await client.channels.fetch(session.channelId);
      const permError = checkChannelSendPermissions(channel, interaction.guild.members.me);
      if (permError) {
        return interaction.editReply({ content: permError });
      }

      let resolvedAttachment = session.attachment;
      if (resolvedAttachment?.url && !resolvedAttachment.buffer) {
        const res = await fetch(resolvedAttachment.url);
        if (!res.ok) {
          return interaction.editReply({
            content: `❌ Không tải được file đính kèm (HTTP ${res.status}). Hãy thử lại.`
          });
        }
        const buf = Buffer.from(await res.arrayBuffer());
        if (!buf.length) {
          return interaction.editReply({
            content: "❌ File đính kèm trống hoặc đã hết hạn. Hãy thử lại."
          });
        }
        resolvedAttachment = { ...resolvedAttachment, buffer: buf };
      }

      const payload = buildPlainTextPayload({
        content,
        imageUrl: session.imageUrl || null,
        attachment: resolvedAttachment,
        replyToId: session.replyToId,
        allowPing: Boolean(session.allowPing)
      });

      const sent = await channel.send(payload);
      return interaction.editReply({
        content: `✅ Đã gửi tin nhắn văn bản tại ${channel}.\n🔗 ${sent.url}`
      });
    }

    if (kind === "quick") {
      const title = interaction.fields.getTextInputValue("title");
      const content = interaction.fields.getTextInputValue("content");
      const footer = interaction.fields.getTextInputValue("footer");

      const channel = await client.channels.fetch(session.channelId);
      const permError = checkChannelSendPermissions(channel, interaction.guild.members.me);
      if (permError) {
        return interaction.editReply({ content: permError });
      }

      const payload = buildContainerPayload(
        {
          ...session.spec,
          title,
          content,
          footer
        },
        { allowPing: Boolean(session.allowPing) }
      );

      if (session.attachment) {
        payload.files = [
          new AttachmentBuilder(session.attachment.url, {
            name: session.attachment.name
          })
        ];
      }

      const sent = await channel.send(payload);
      return interaction.editReply({
        content: `✅ Đã gửi tin nhắn Components V2 tại ${channel}.\n🔗 ${sent.url}`
      });
    }

    if (kind === "edit") {
      const title = interaction.fields.getTextInputValue("title");
      const content = interaction.fields.getTextInputValue("content");
      const footer = interaction.fields.getTextInputValue("footer");

      const channel = await client.channels.fetch(session.channelId);
      if (!channel || !channel.isTextBased()) {
        return interaction.editReply({ content: "❌ Không tìm thấy kênh." });
      }

      const message = await channel.messages.fetch(session.messageId);
      if (message.author?.id !== client.user.id) {
        return interaction.editReply({ content: "❌ Bot chỉ sửa được tin nhắn do chính bot gửi." });
      }

      const payload = buildContainerPayload(
        {
          ...session.spec,
          title,
          content,
          footer
        },
        { isEdit: true }
      );

      if (session.attachment) {
        payload.files = [
          new AttachmentBuilder(session.attachment.url, {
            name: session.attachment.name
          })
        ];
      }

      await message.edit(payload);
      return interaction.editReply({
        content: `✅ Đã cập nhật tin nhắn.\n🔗 ${message.url}`
      });
    }

    if (kind === "panel_create") {
      const title = interaction.fields.getTextInputValue("title");
      const content = interaction.fields.getTextInputValue("content");
      const footer = interaction.fields.getTextInputValue("footer");

      const existing = getPanel(session.guildId, session.panelId);
      const panelData = {
        ...(existing || {}),
        ...session.spec,
        title,
        content,
        footer,
        buttons: session.spec.buttons ?? existing?.buttons ?? [],
        select: session.spec.select ?? existing?.select ?? null
      };

      // Xác thực payload trước khi lưu
      buildContainerPayload(panelData, {
        guildId: session.guildId,
        panelId: session.panelId
      });

      const saved = savePanel(session.guildId, session.panelId, panelData);
      const syncResult = await syncPostedPanel(client, saved);

      return interaction.editReply({
        content:
          `✅ Đã lưu panel \`${saved.id}\`.` +
          (syncResult.synced
            ? "\n🔄 Đã tự động cập nhật tin nhắn đang đăng!"
            : "\n👉 Dùng `/panel send panel:" + saved.id + "` để đăng lên kênh.")
      });
    }

    if (kind === "panel_text") {
      const title = interaction.fields.getTextInputValue("title");
      const content = interaction.fields.getTextInputValue("content");
      const footer = interaction.fields.getTextInputValue("footer");

      const existing = getPanel(session.guildId, session.panelId);
      if (!existing) {
        return interaction.editReply({ content: "❌ Không tìm thấy panel." });
      }

      const updatedSpec = { ...existing, title, content, footer };
      buildContainerPayload(updatedSpec, {
        guildId: session.guildId,
        panelId: session.panelId
      });

      const saved = savePanel(session.guildId, session.panelId, updatedSpec);
      const syncResult = await syncPostedPanel(client, saved);

      return interaction.editReply({
        content:
          `✅ Đã cập nhật nội dung panel \`${saved.id}\`.` +
          (syncResult.synced ? "\n🔄 Tin nhắn đã đăng cũng đã được cập nhật." : "")
      });
    }

    if (kind === "option") {
      const responseTitle = interaction.fields.getTextInputValue("response_title");
      const responseBody = interaction.fields.getTextInputValue("response_body");
      const responseImage = interaction.fields.getTextInputValue("response_image").trim();

      const existing = getPanel(session.guildId, session.panelId);
      if (!existing) {
        return interaction.editReply({ content: "❌ Không tìm thấy panel." });
      }

      const select = existing.select || {
        placeholder: "Chọn gì chọn nhanh đi ><",
        options: []
      };
      const options = Array.isArray(select.options) ? [...select.options] : [];

      const newOption = {
        ...session.optionMeta,
        responseTitle,
        responseBody,
        responseImage: responseImage || null
      };

      const idx = options.findIndex(o => o.value === newOption.value);
      if (idx >= 0) {
        options[idx] = newOption;
      } else {
        if (options.length >= 25) {
          return interaction.editReply({
            content: "❌ Mỗi menu chỉ tối đa 25 lựa chọn (giới hạn Discord)."
          });
        }
        options.push(newOption);
      }

      const updated = {
        ...existing,
        select: {
          ...select,
          options
        }
      };

      buildContainerPayload(updated, {
        guildId: session.guildId,
        panelId: session.panelId
      });

      const saved = savePanel(session.guildId, session.panelId, updated);
      const syncResult = await syncPostedPanel(client, saved);

      return interaction.editReply({
        content:
          `✅ Đã ${idx >= 0 ? "cập nhật" : "thêm"} mục **${newOption.label}** (` +
          `\`${newOption.value}\`) vào menu của panel \`${saved.id}\`.` +
          (syncResult.synced ? "\n🔄 Menu trên kênh đã được cập nhật tự động." : "")
      });
    }

    if (kind === "button") {
      const responseTitle = interaction.fields.getTextInputValue("response_title");
      const responseBody = interaction.fields.getTextInputValue("response_body");
      const responseImage = interaction.fields.getTextInputValue("response_image").trim();

      const existing = getPanel(session.guildId, session.panelId);
      if (!existing) {
        return interaction.editReply({ content: "❌ Không tìm thấy panel." });
      }

      const buttons = Array.isArray(existing.buttons) ? [...existing.buttons] : [];
      if (buttons.length >= 5) {
        return interaction.editReply({
          content: "❌ Mỗi hàng nút tối đa 5 nút (giới hạn Discord)."
        });
      }

      const newButton = {
        ...session.buttonMeta,
        responseTitle,
        responseBody,
        responseImage: responseImage || null
      };

      buttons.push(newButton);
      const updated = { ...existing, buttons };

      buildContainerPayload(updated, {
        guildId: session.guildId,
        panelId: session.panelId
      });

      const saved = savePanel(session.guildId, session.panelId, updated);
      const syncResult = await syncPostedPanel(client, saved);

      return interaction.editReply({
        content:
          `✅ Đã thêm nút tương tác **${newButton.label}** vào panel \`${saved.id}\`.` +
          (syncResult.synced ? "\n🔄 Tin nhắn đang đăng đã được cập nhật." : "")
      });
    }

    if (kind === "sticky") {
      const title = interaction.fields.getTextInputValue("title");
      const content = interaction.fields.getTextInputValue("content");
      const footer = interaction.fields.getTextInputValue("footer");

      const spec = {
        ...session.spec,
        title,
        content,
        footer
      };

      buildContainerPayload(spec, {
        guildId: session.guildId,
        panelId: "sticky"
      });

      const channel = await client.channels.fetch(session.channelId);
      const permError = checkChannelSendPermissions(channel, interaction.guild.members.me);
      if (permError) {
        return interaction.editReply({ content: permError });
      }

      setSticky(session.channelId, {
        guildId: session.guildId,
        channelId: session.channelId,
        spec,
        cooldownMs: session.cooldownMs,
        minMessages: session.minMessages,
        lastMessageId: session.previousStickyMessageId || null,
        paused: false
      });

      const sent = await repostStickyInChannel(channel, client);
      return interaction.editReply({
        content: sent
          ? `✅ Đã bật Sticky Message tại ${channel}.\n🔗 ${sent.url}`
          : `⚠️ Đã lưu Sticky cho ${channel} nhưng chưa gửi được tin nhắn ngay.`
      });
    }

    if (kind === "schedule") {
      const title = interaction.fields.getTextInputValue("title");
      const content = interaction.fields.getTextInputValue("content");
      const footer = interaction.fields.getTextInputValue("footer");

      const spec = {
        ...session.spec,
        title,
        content,
        footer
      };

      buildContainerPayload(spec, {
        guildId: session.guildId,
        panelId: "schedule",
        allowPing: Boolean(session.allowPing)
      });

      const scheduleId = crypto.randomBytes(4).toString("hex");
      setSchedule(scheduleId, {
        guildId: session.guildId,
        channelId: session.channelId,
        spec,
        allowPing: Boolean(session.allowPing),
        sendAt: session.sendAt,
        createdBy: interaction.user.id
      });
      scheduleDispatch(client, scheduleId, session.sendAt);

      const ts = Math.floor(Number(session.sendAt) / 1000);
      return interaction.editReply({
        content:
          `⏰ Đã lên lịch gửi thông báo tại <#${session.channelId}>.\n` +
          `> Thời gian gửi: <t:${ts}:F> (<t:${ts}:R>)\n` +
          `> Mã lịch: \`${scheduleId}\``
      });
    }

    return interaction.editReply({ content: "❌ Loại biểu mẫu không hợp lệ." });
  } catch (error) {
    console.error("[MODAL STUDIO ERROR]", error);
    return interaction.editReply({
      content: `❌ Lỗi: ${error.message || "Không thể xử lý yêu cầu."}`
    });
  }
}
