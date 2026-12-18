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
  addConfessionEntry,
  getConfessionConfig,
  toggleConfessionLike
} from "../utils/confessionStore.js";

export function buildConfessionModal(guildId) {
  const modal = new ModalBuilder()
    .setCustomId(`yunki:modal:cfs:${guildId}`)
    .setTitle("💌 Gửi Confession / Góp ý ẩn danh");

  const topicInput = new TextInputBuilder()
    .setCustomId("topic")
    .setLabel("Chủ đề / Tiêu đề ngắn (tùy chọn)")
    .setStyle(TextInputStyle.Short)
    .setMaxLength(100)
    .setRequired(false)
    .setPlaceholder("Ví dụ: Góp ý event, Tâm sự, Hỏi đáp...");

  const contentInput = new TextInputBuilder()
    .setCustomId("content")
    .setLabel("Nội dung ẩn danh của bạn")
    .setStyle(TextInputStyle.Paragraph)
    .setMinLength(5)
    .setMaxLength(2000)
    .setRequired(true)
    .setPlaceholder("Nhập tâm sự hoặc góp ý của bạn (danh tính sẽ được ẩn hoàn toàn)...");

  modal.addComponents(
    new ActionRowBuilder().addComponents(topicInput),
    new ActionRowBuilder().addComponents(contentInput)
  );
  return modal;
}

export function buildConfessionPanelPayload(guildId, customTitle) {
  const container = new ContainerBuilder()
    .setAccentColor(0xeb459e)
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        customTitle || "## 💌 CONFESSION & GÓP Ý ẨN DANH"
      )
    )
    .addSeparatorComponents(
      new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small)
    )
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        "• Danh tính của bạn được **ẩn hoàn toàn** khi đăng lên kênh.\n" +
        "• Hãy giữ thái độ văn minh, tôn trọng mọi người và tuân thủ nội quy server.\n" +
        "• Bấm nút bên dưới để viết bài ngay!"
      )
    )
    .addActionRowComponents(
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`yunki:cfs:open:${guildId}`)
          .setLabel("Gửi Confession / Góp ý")
          .setEmoji("💌")
          .setStyle(ButtonStyle.Primary)
      )
    );

  return {
    components: [container],
    flags: MessageFlags.IsComponentsV2
  };
}

export function buildConfessionPostPayload({
  guildId,
  number,
  topic,
  content,
  likeCount = 0
}) {
  const header = topic
    ? `### 💌 Confession #${number} — ${topic}`
    : `### 💌 Confession #${number}`;

  const container = new ContainerBuilder()
    .setAccentColor(0xeb459e)
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(header))
    .addSeparatorComponents(
      new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small)
    )
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(content))
    .addSeparatorComponents(
      new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small)
    )
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(`-# ${brandFooter()} • Ẩn danh`)
    )
    .addActionRowComponents(
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`yunki:cfs:like:${guildId}:${number}`)
          .setLabel(`Thả tim (${likeCount})`)
          .setEmoji("❤️")
          .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
          .setCustomId(`yunki:cfs:open:${guildId}`)
          .setLabel("Gửi bài ẩn danh")
          .setEmoji("💌")
          .setStyle(ButtonStyle.Primary)
      )
    );

  return {
    components: [container],
    flags: MessageFlags.IsComponentsV2,
    allowedMentions: { parse: [] }
  };
}

export async function handleConfessionButton(interaction) {
  if (!interaction.customId?.startsWith("yunki:cfs:")) return false;

  const parts = interaction.customId.split(":");
  const action = parts[2];
  const guildId = parts[3] || interaction.guildId;

  if (action === "open") {
    const cfg = getConfessionConfig(guildId);
    if (!cfg.enabled || !cfg.channelId) {
      await replyEphemeral(interaction, "❌ Hệ thống Confession chưa được bật ở server này.");
      return true;
    }

    await interaction.showModal(buildConfessionModal(guildId));
    return true;
  }

  if (action === "like") {
    const number = parts[4];
    const result = toggleConfessionLike(guildId, number, interaction.user.id);
    if (!result) {
      await replyEphemeral(interaction, "❌ Không tìm thấy bài Confession này.");
      return true;
    }

    const msg = interaction.message;
    const container = msg.components?.[0];
    if (container) {
      const json = typeof container.toJSON === "function" ? container.toJSON() : container;
      const updated = JSON.parse(JSON.stringify(json));
      const row = updated.components?.find(c => c.type === 1);
      const likeBtn = row?.components?.find(b => b.custom_id?.startsWith("yunki:cfs:like:"));
      if (likeBtn) {
        likeBtn.label = `Thả tim (${result.count})`;
      }
      await interaction.update({ components: [updated] });
    } else {
      await replyEphemeral(
        interaction,
        result.liked ? "❤️ Đã thả tim!" : "💔 Đã bỏ thả tim."
      );
    }
    return true;
  }

  return false;
}

export async function handleConfessionModal(interaction, client) {
  if (!interaction.customId?.startsWith("yunki:modal:cfs:")) return false;

  const guildId = interaction.customId.split(":")[3] || interaction.guildId;
  const cfg = getConfessionConfig(guildId);

  if (!cfg.enabled || !cfg.channelId) {
    await replyEphemeral(interaction, "❌ Hệ thống Confession hiện đang tắt.");
    return true;
  }

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const topic = interaction.fields.getTextInputValue("topic").trim();
  const content = interaction.fields.getTextInputValue("content").trim();

  const channel = await client.channels.fetch(cfg.channelId).catch(() => null);
  if (!channel || !channel.isTextBased()) {
    await interaction.editReply({ content: "❌ Không tìm thấy kênh Confession." });
    return true;
  }

  const me = channel.guild?.members?.me;
  const perms = me ? channel.permissionsFor(me) : null;
  if (!perms?.has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages])) {
    await interaction.editReply({
      content: "❌ Bot thiếu quyền gửi tin nhắn ở kênh Confession."
    });
    return true;
  }

  const nextNum = cfg.counter + 1;
  const payload = buildConfessionPostPayload({
    guildId,
    number: nextNum,
    topic,
    content
  });

  const sent = await channel.send(payload);
  addConfessionEntry(guildId, {
    authorId: interaction.user.id,
    messageId: sent.id,
    topic
  });

  // Tự mở Thread bàn luận nếu bot có quyền CreatePublicThreads
  if (perms?.has(PermissionFlagsBits.CreatePublicThreads) && typeof sent.startThread === "function") {
    sent
      .startThread({
        name: `💬 Bàn luận Confession #${nextNum}`,
        autoArchiveDuration: 1440
      })
      .catch(() => {});
  }

  // Ghi log cho Staff (ẩn với member) nếu đã cài logChannelId
  if (cfg.logChannelId) {
    const logChannel = await client.channels.fetch(cfg.logChannelId).catch(() => null);
    if (logChannel && logChannel.isTextBased()) {
      logChannel
        .send({
          content:
            `🕵️ **Confession #${nextNum}** gửi bởi ${interaction.user} (\`${interaction.user.id}\`)\n` +
            `> Link: ${sent.url}`,
          allowedMentions: { parse: [] }
        })
        .catch(() => {});
    }
  }

  await interaction.editReply({
    content: `✅ Đã đăng **Confession #${nextNum}** ẩn danh tại ${channel}!\n🔗 ${sent.url}`
  });
  return true;
}
