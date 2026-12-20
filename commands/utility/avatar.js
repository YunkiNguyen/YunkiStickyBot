import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  MessageFlags,
  SlashCommandBuilder,
  TextDisplayBuilder
} from "discord.js";

export default {
  data: new SlashCommandBuilder()
    .setName("avatar")
    .setDescription("Xem và tải ảnh đại diện (Avatar) cỡ lớn của thành viên.")
    .addUserOption(option =>
      option
        .setName("user")
        .setDescription("Thành viên cần xem avatar (để trống = chính bạn)")
        .setRequired(false)
    ),

  async execute(interaction) {
    const user = interaction.options.getUser("user") || interaction.user;
    const member = interaction.guild
      ? await interaction.guild.members.fetch(user.id).catch(() => null)
      : null;

    const globalAvatar = user.displayAvatarURL({ size: 1024 });
    const serverAvatar = member?.avatar ? member.displayAvatarURL({ size: 1024 }) : null;

    const gallery = new MediaGalleryBuilder().addItems(
      new MediaGalleryItemBuilder().setURL(serverAvatar || globalAvatar)
    );

    const buttons = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setLabel("Mở Avatar chính")
        .setStyle(ButtonStyle.Link)
        .setURL(globalAvatar)
    );

    if (serverAvatar) {
      buttons.addComponents(
        new ButtonBuilder()
          .setLabel("Mở Avatar server")
          .setStyle(ButtonStyle.Link)
          .setURL(serverAvatar)
      );
    }

    const container = new ContainerBuilder()
      .setAccentColor(0x5865f2)
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(`### 🖼️ Avatar của ${user.username}`)
      )
      .addMediaGalleryComponents(gallery)
      .addActionRowComponents(buttons);

    return interaction.reply({
      components: [container],
      flags: MessageFlags.IsComponentsV2
    });
  }
};
