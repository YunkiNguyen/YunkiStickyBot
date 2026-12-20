import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  MessageFlags,
  ModalBuilder,
  PermissionFlagsBits,
  SeparatorBuilder,
  SeparatorSpacingSize,
  TextDisplayBuilder,
  TextInputBuilder,
  TextInputStyle
} from "discord.js";
import { brandFooter } from "../config.js";
import { replyEphemeral } from "../utils/interaction.js";
import {
  addSuggestionEntry,
  getSuggestConfig,
  setSuggestionStatus,
  voteSuggestion
} from "../utils/suggestStore.js";

const STATUS_META = {
  pending: { label: "⏳ Đang bình chọn", color: 0x5865f2 },
  approved: { label: "✅ Đã chấp nhận", color: 0x57f287 },
  rejected: { label: "❌ Từ chối", color: 0xed4245 }
};

export function buildSuggestModal(guildId) {
  const modal = new ModalBuilder()
    .setCustomId(`yunki:modal:suggest:${guildId}`)
    .setTitle("💡 Gửi Góp Ý / Đề Xuất");

  const titleInput = new TextInputBuilder()
    .setCustomId("title")
    .setLabel("Tiêu đề đề xuất")
    .setStyle(TextInputStyle.Short)
    .setMinLength(3)
    .setMaxLength(120)
    .setRequired(true)
    .setPlaceholder("Ví dụ: Thêm kênh voice nghe nhạc / Tổ chức giải đấu...");

  const contentInput = new TextInputBuilder()
    .setCustomId("content")
    .setLabel("Nội dung chi tiết")
    .setStyle(TextInputStyle.Paragraph)
    .setMinLength(10)
    .setMaxLength(2000)
    .setRequired(true)
    .setPlaceholder("Mô tả rõ ý tưởng của bạn để mọi người dễ bình chọn...");

  modal.addComponents(
    new ActionRowBuilder().addComponents(titleInput),
    new ActionRowBuilder().addComponents(contentInput)
  );
  return modal;
}

export function buildSuggestionPayload({
  guildId,
  number,
  authorId,
  title,
  content,
  status = "pending",
  upCount = 0,
  downCount = 0,
  reviewedBy = null
}) {
  const meta = STATUS_META[status] || STATUS_META.pending;
  const closed = status !== "pending";

  const statusLine = reviewedBy
    ? `**Trạng thái:** ${meta.label} (bởi <@${reviewedBy}>)`
    : `**Trạng thái:** ${meta.label}`;

  const container = new ContainerBuilder()
    .setAccentColor(meta.color)
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(`### 💡 Góp ý #${number}: ${title}`)
    )
    .addSeparatorComponents(
      new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small)
    )
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `${content}\n\n` +
        `> 👤 **Người đề xuất:** <@${authorId}>\n` +
        `> ${statusLine}`
      )
    )
    .addSeparatorComponents(
      new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small)
    )
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(`-# ${brandFooter()}`)
    )
    .addActionRowComponents(
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`yunki:sug:up:${guildId}:${number}`)
          .setLabel(`Đồng ý (${upCount})`)
          .setEmoji("👍")
          .setStyle(ButtonStyle.Success)
          .setDisabled(closed),
        new ButtonBuilder()
          .setCustomId(`yunki:sug:down:${guildId}:${number}`)
          .setLabel(`Không đồng ý (${downCount})`)
          .setEmoji("👎")
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(closed),
        new ButtonBuilder()
          .setCustomId(`yunki:sug:approve:${guildId}:${number}`)
          .setLabel("Duyệt")
          .setEmoji("✅")
          .setStyle(ButtonStyle.Primary)
          .setDisabled(closed),
        new ButtonBuilder()
          .setCustomId(`yunki:sug:reject:${guildId}:${number}`)
          .setLabel("Từ chối")
          .setEmoji("✖️")
          .setStyle(ButtonStyle.Danger)
          .setDisabled(closed)
      )
    );

  return {
    components: [container],
    flags: MessageFlags.IsComponentsV2,
    allowedMentions: { parse: [] }
  };
}

export async function handleSuggestButton(interaction) {
  if (!interaction.customId?.startsWith("yunki:sug:")) return false;

  const parts = interaction.customId.split(":");
  const action = parts[2];
  const guildId = parts[3] || interaction.guildId;
  const number = parts[4];

  if (action === "up" || action === "down") {
    const res = voteSuggestion(guildId, number, interaction.user.id, action);
    if (!res) {
      await replyEphemeral(interaction, "❌ Không tìm thấy góp ý này.");
      return true;
    }

    const payload = buildSuggestionPayload({
      guildId,
      number: res.entry.number,
      authorId: res.entry.authorId,
      title: res.entry.title,
      content: res.entry.content,
      status: res.entry.status,
      upCount: res.upCount,
      downCount: res.downCount,
      reviewedBy: res.entry.reviewedBy
    });

    const { flags: _flags, allowedMentions: _am, ...updatePayload } = payload;
    await interaction.update(updatePayload);
    return true;
  }

  if (action === "approve" || action === "reject") {
    if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
      await replyEphemeral(interaction, "❌ Chỉ Staff có quyền **Manage Server** mới được duyệt góp ý.");
      return true;
    }

    const nextStatus = action === "approve" ? "approved" : "rejected";
    const entry = setSuggestionStatus(guildId, number, nextStatus, interaction.user.id);
    if (!entry) {
      await replyEphemeral(interaction, "❌ Không tìm thấy góp ý này.");
      return true;
    }

    const payload = buildSuggestionPayload({
      guildId,
      number: entry.number,
      authorId: entry.authorId,
      title: entry.title,
      content: entry.content,
      status: entry.status,
      upCount: entry.upvotes?.length ?? 0,
      downCount: entry.downvotes?.length ?? 0,
      reviewedBy: entry.reviewedBy
    });

    const { flags: _flags, allowedMentions: _am, ...updatePayload } = payload;
    await interaction.update(updatePayload);
    return true;
  }

  return false;
}

export async function handleSuggestModal(interaction, client) {
  if (!interaction.customId?.startsWith("yunki:modal:suggest:")) return false;

  const guildId = interaction.customId.split(":")[3] || interaction.guildId;
  const cfg = getSuggestConfig(guildId);

  if (!cfg.enabled || !cfg.channelId) {
    await replyEphemeral(interaction, "❌ Hệ thống Góp ý chưa được bật ở server này.");
    return true;
  }

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const title = interaction.fields.getTextInputValue("title").trim();
  const content = interaction.fields.getTextInputValue("content").trim();

  const channel = await client.channels.fetch(cfg.channelId).catch(() => null);
  if (!channel || !channel.isTextBased()) {
    await interaction.editReply({ content: "❌ Không tìm thấy kênh Góp ý." });
    return true;
  }

  const me = channel.guild?.members?.me;
  const perms = me ? channel.permissionsFor(me) : null;
  if (!perms?.has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages])) {
    await interaction.editReply({ content: "❌ Bot thiếu quyền gửi tin nhắn ở kênh Góp ý." });
    return true;
  }

  const nextNum = cfg.counter + 1;
  const payload = buildSuggestionPayload({
    guildId,
    number: nextNum,
    authorId: interaction.user.id,
    title,
    content
  });

  const sent = await channel.send(payload);
  addSuggestionEntry(guildId, {
    authorId: interaction.user.id,
    messageId: sent.id,
    title,
    content
  });

  if (perms?.has(PermissionFlagsBits.CreatePublicThreads) && typeof sent.startThread === "function") {
    sent
      .startThread({
        name: `💬 Thảo luận góp ý #${nextNum}`,
        autoArchiveDuration: 1440
      })
      .catch(() => {});
  }

  await interaction.editReply({
    content: `✅ Đã gửi **Góp ý #${nextNum}** tại ${channel}!\n🔗 ${sent.url}`
  });
  return true;
}
