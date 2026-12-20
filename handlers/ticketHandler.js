import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  ContainerBuilder,
  MessageFlags,
  PermissionFlagsBits,
  SeparatorBuilder,
  SeparatorSpacingSize,
  TextDisplayBuilder
} from "discord.js";
import { brandFooter } from "../config.js";
import { replyEphemeral } from "../utils/interaction.js";
import {
  getTicketByChannel,
  getTicketConfig,
  getUserOpenTicket,
  registerOpenTicket,
  removeOpenTicket
} from "../utils/ticketStore.js";

export function buildTicketPanelPayload(guildId, customTitle) {
  const container = new ContainerBuilder()
    .setAccentColor(0x57f287)
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        customTitle || "## 🎫 TRUNG TÂM HỖ TRỢ & TICKET"
      )
    )
    .addSeparatorComponents(
      new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small)
    )
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        "• Cần hỗ trợ, báo cáo vi phạm hoặc liên hệ Staff? Bấm nút bên dưới để mở kênh riêng.\n" +
        "• Vui lòng trình bày rõ vấn đề khi Ticket được tạo để Staff xử lý nhanh nhất!"
      )
    )
    .addActionRowComponents(
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`yunki:ticket:open:${guildId}`)
          .setLabel("Tạo Ticket Hỗ Trợ")
          .setEmoji("🎫")
          .setStyle(ButtonStyle.Success)
      )
    );

  return {
    components: [container],
    flags: MessageFlags.IsComponentsV2
  };
}

export function buildTicketWelcomePayload({ guildId, channelId, ownerId, staffRoleId, number }) {
  const container = new ContainerBuilder()
    .setAccentColor(0x5865f2)
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(`## 🎫 Ticket #${String(number).padStart(4, "0")}`)
    )
    .addSeparatorComponents(
      new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small)
    )
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `Xin chào <@${ownerId}>!\n` +
        (staffRoleId ? `Đội ngũ <@&${staffRoleId}> sẽ hỗ trợ bạn sớm nhất có thể.\n` : "") +
        "Hãy mô tả chi tiết vấn đề của bạn tại đây. Khi xong việc, bấm nút **Đóng Ticket** bên dưới."
      )
    )
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(`-# ${brandFooter()}`)
    )
    .addActionRowComponents(
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`yunki:ticket:close:${guildId}:${channelId}`)
          .setLabel("Đóng Ticket")
          .setEmoji("🔒")
          .setStyle(ButtonStyle.Danger)
      )
    );

  return {
    components: [container],
    flags: MessageFlags.IsComponentsV2,
    allowedMentions: {
      users: [ownerId],
      roles: staffRoleId ? [staffRoleId] : []
    }
  };
}

export async function createTicketForMember(interaction) {
  const guild = interaction.guild;
  const user = interaction.user;
  const cfg = getTicketConfig(guild.id);

  if (!cfg.enabled) {
    return { ok: false, message: "❌ Hệ thống Ticket chưa được bật ở server này." };
  }

  const botMember = guild.members.me;
  if (!botMember?.permissions.has(PermissionFlagsBits.ManageChannels)) {
    return { ok: false, message: "❌ Bot thiếu quyền **Manage Channels** để tạo kênh Ticket." };
  }

  const existing = getUserOpenTicket(guild.id, user.id);
  if (existing) {
    const existingChan = await guild.channels.fetch(existing.channelId).catch(() => null);
    if (existingChan) {
      return {
        ok: false,
        message: `ℹ️ Bạn đang có một Ticket chưa đóng tại ${existingChan}.`
      };
    }
    removeOpenTicket(guild.id, existing.channelId);
  }

  const nextNum = cfg.counter + 1;
  const safeName = user.username.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 14) || "user";
  const channelName = `ticket-${safeName}-${String(nextNum).padStart(4, "0")}`;

  const permissionOverwrites = [
    {
      id: guild.id,
      deny: [PermissionFlagsBits.ViewChannel]
    },
    {
      id: user.id,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory,
        PermissionFlagsBits.AttachFiles
      ]
    },
    {
      id: botMember.id,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ManageChannels,
        PermissionFlagsBits.ReadMessageHistory
      ]
    }
  ];

  if (cfg.staffRoleId) {
    const staffRole = guild.roles.cache.get(cfg.staffRoleId);
    if (staffRole) {
      permissionOverwrites.push({
        id: staffRole.id,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ReadMessageHistory,
          PermissionFlagsBits.AttachFiles
        ]
      });
    }
  }

  let parent = null;
  if (cfg.categoryId) {
    const cat = await guild.channels.fetch(cfg.categoryId).catch(() => null);
    if (cat && cat.type === ChannelType.GuildCategory) {
      parent = cat.id;
    }
  }

  const channel = await guild.channels.create({
    name: channelName,
    type: ChannelType.GuildText,
    parent,
    permissionOverwrites,
    reason: `Ticket created by ${user.tag}`
  });

  const entry = registerOpenTicket(guild.id, {
    channelId: channel.id,
    ownerId: user.id
  });

  await channel.send(
    buildTicketWelcomePayload({
      guildId: guild.id,
      channelId: channel.id,
      ownerId: user.id,
      staffRoleId: cfg.staffRoleId,
      number: entry.number
    })
  );

  return { ok: true, channel, entry };
}

export async function closeTicketChannel({ guild, channel, closedBy, reason }) {
  const cfg = getTicketConfig(guild.id);
  const ticket = removeOpenTicket(guild.id, channel.id);

  if (cfg.logChannelId) {
    const logChannel = await guild.channels.fetch(cfg.logChannelId).catch(() => null);
    if (logChannel && logChannel.isTextBased()) {
      logChannel
        .send({
          content:
            `🔒 **Ticket #${ticket ? String(ticket.number).padStart(4, "0") : channel.name}** đã được đóng bởi ${closedBy}` +
            (ticket?.ownerId ? ` (Chủ ticket: <@${ticket.ownerId}>)` : "") +
            (reason ? `\n> Lý do: ${reason}` : ""),
          allowedMentions: { parse: [] }
        })
        .catch(() => {});
    }
  }

  setTimeout(() => {
    channel.delete(`Ticket closed by ${closedBy.tag}`).catch(() => {});
  }, 3_000);

  return ticket;
}

export async function handleTicketButton(interaction) {
  if (!interaction.customId) return false;

  const isTicketBtn = interaction.customId.startsWith("yunki:ticket:");
  const isPanelTicketBtn = interaction.customId.startsWith("yunki:panel:ticket:");
  if (!isTicketBtn && !isPanelTicketBtn) return false;

  if (!interaction.guild) {
    await replyEphemeral(interaction, "❌ Ticket chỉ hoạt động trong server.");
    return true;
  }

  if (isPanelTicketBtn || interaction.customId.startsWith("yunki:ticket:open:")) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    try {
      const result = await createTicketForMember(interaction);
      if (!result.ok) {
        await interaction.editReply({ content: result.message });
      } else {
        await interaction.editReply({
          content: `✅ Đã tạo Ticket của bạn tại ${result.channel}.`
        });
      }
    } catch (error) {
      console.error("[TICKET CREATE ERROR]", error);
      await interaction.editReply({ content: "❌ Không thể tạo kênh Ticket." });
    }
    return true;
  }

  if (interaction.customId.startsWith("yunki:ticket:close:")) {
    const ticket = getTicketByChannel(interaction.guildId, interaction.channelId);
    if (!ticket) {
      await replyEphemeral(interaction, "❌ Kênh này không phải Ticket đang mở.");
      return true;
    }

    const cfg = getTicketConfig(interaction.guildId);
    const isOwner = ticket.ownerId === interaction.user.id;
    const isStaff =
      interaction.memberPermissions?.has(PermissionFlagsBits.ManageChannels) ||
      (cfg.staffRoleId && interaction.member?.roles?.cache?.has(cfg.staffRoleId));

    if (!isOwner && !isStaff) {
      await replyEphemeral(interaction, "❌ Bạn không có quyền đóng Ticket này.");
      return true;
    }

    await interaction.reply({
      content: "🔒 Đang đóng Ticket và xóa kênh sau **3 giây**..."
    });

    await closeTicketChannel({
      guild: interaction.guild,
      channel: interaction.channel,
      closedBy: interaction.user
    });
    return true;
  }

  return false;
}
