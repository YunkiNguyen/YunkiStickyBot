import { SlashCommandBuilder, EmbedBuilder, MessageFlags } from "discord.js";
import { formatUptime } from "../../utils/duration.js";

export default {
  data: new SlashCommandBuilder().setName("status").setDescription("Xem trạng thái hệ thống."),
  async execute(interaction, client) {
    const embed = new EmbedBuilder()
      .setTitle("📊 Trạng thái hệ thống")
      .addFields(
        { name: "📡 Ping", value: `${Math.round(client.ws.ping)} ms`, inline: true },
        { name: "🕐 Uptime", value: formatUptime(process.uptime()), inline: true },
        { name: "💾 RAM", value: `${(process.memoryUsage().rss / 1024 / 1024).toFixed(2)} MB`, inline: true },
        { name: "🏠 Servers", value: `${client.guilds.cache.size}`, inline: true }
      )
      .setColor("#4B79F6").setTimestamp();
    return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
  }
};
