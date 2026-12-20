import { MessageFlags, SlashCommandBuilder } from "discord.js";
import { setAfk } from "../../utils/afkStore.js";

export default {
  data: new SlashCommandBuilder()
    .setName("afk")
    .setDescription("Bật trạng thái AFK (bận); bot sẽ nhắc nếu có ai tag bạn.")
    .addStringOption(option =>
      option
        .setName("reason")
        .setDescription("Lý do AFK (mặc định: Đang bận)")
        .setMaxLength(200)
        .setRequired(false)
    ),

  async execute(interaction) {
    const reason = interaction.options.getString("reason") || "Đang bận";
    setAfk(interaction.guildId, interaction.user.id, reason);

    return interaction.reply({
      content: `💤 Đã bật trạng thái AFK cho **${interaction.user.username}**: ${reason}`,
      flags: MessageFlags.Ephemeral
    });
  }
};
