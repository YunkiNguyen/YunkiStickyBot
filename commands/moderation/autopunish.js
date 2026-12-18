import {
  EmbedBuilder,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder
} from "discord.js";
import { brandFooter } from "../../config.js";
import { formatAutoPunishRule } from "../../utils/autoPunish.js";
import {
  DEFAULT_AUTO_PUNISH_RULES,
  getAutoPunishConfig,
  setAutoPunishConfig
} from "../../utils/guildSettingsStore.js";

export default {
  data: new SlashCommandBuilder()
    .setName("autopunish")
    .setDescription("Tự động phạt (timeout/kick/ban) khi thành viên đạt đủ số cảnh cáo (/warn).")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)

    .addSubcommand(sub =>
      sub
        .setName("preset")
        .setDescription("Bật nhanh cấu hình chuẩn cộng đồng (3 warn: Timeout 10p, 5 warn: Timeout 1 ngày).")
    )

    .addSubcommand(sub =>
      sub
        .setName("set-rule")
        .setDescription("Thêm hoặc cập nhật 1 mốc tự động phạt theo số cảnh cáo.")
        .addIntegerOption(option =>
          option
            .setName("warnings")
            .setDescription("Số cảnh cáo để kích hoạt (1 - 20)")
            .setMinValue(1)
            .setMaxValue(20)
            .setRequired(true)
        )
        .addStringOption(option =>
          option
            .setName("action")
            .setDescription("Hình phạt áp dụng")
            .addChoices(
              { name: "Timeout", value: "timeout" },
              { name: "Kick", value: "kick" },
              { name: "Ban", value: "ban" }
            )
            .setRequired(true)
        )
        .addIntegerOption(option =>
          option
            .setName("timeout_minutes")
            .setDescription("Số phút timeout (mặc định 10 phút, tối đa 40320 = 28 ngày)")
            .setMinValue(1)
            .setMaxValue(40320)
            .setRequired(false)
        )
    )

    .addSubcommand(sub =>
      sub
        .setName("remove-rule")
        .setDescription("Xóa một mốc cảnh cáo khỏi danh sách Auto-Punish.")
        .addIntegerOption(option =>
          option
            .setName("warnings")
            .setDescription("Số cảnh cáo của mốc cần xóa")
            .setMinValue(1)
            .setMaxValue(20)
            .setRequired(true)
        )
    )

    .addSubcommand(sub =>
      sub
        .setName("off")
        .setDescription("Tạm tắt Auto-Punish cho server này.")
    )

    .addSubcommand(sub =>
      sub
        .setName("status")
        .setDescription("Xem cấu hình Auto-Punish hiện tại.")
    ),

  async execute(interaction) {
    if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
      return interaction.reply({
        content: "❌ Bạn cần quyền **Manage Server** để cấu hình Auto-Punish.",
        flags: MessageFlags.Ephemeral
      });
    }

    const sub = interaction.options.getSubcommand();

    if (sub === "preset") {
      setAutoPunishConfig(interaction.guildId, {
        enabled: true,
        rules: DEFAULT_AUTO_PUNISH_RULES
      });

      return interaction.reply({
        content:
          "✅ Đã bật **Auto-Punish** theo cấu hình chuẩn cộng đồng:\n" +
          "• **3 cảnh cáo:** Timeout **10 phút**\n" +
          "• **5 cảnh cáo:** Timeout **1440 phút (1 ngày)**",
        flags: MessageFlags.Ephemeral
      });
    }

    if (sub === "set-rule") {
      const count = interaction.options.getInteger("warnings");
      const action = interaction.options.getString("action");
      const durationMinutes = interaction.options.getInteger("timeout_minutes") ?? 10;

      const current = getAutoPunishConfig(interaction.guildId);
      const filtered = current.rules.filter(r => r.count !== count);
      const rule =
        action === "timeout"
          ? { count, action, durationMinutes }
          : { count, action };

      filtered.push(rule);
      setAutoPunishConfig(interaction.guildId, {
        enabled: true,
        rules: filtered
      });

      return interaction.reply({
        content:
          `✅ Đã lưu mốc **${count} cảnh cáo** → ${formatAutoPunishRule(rule)} ` +
          "(và bật Auto-Punish).",
        flags: MessageFlags.Ephemeral
      });
    }

    if (sub === "remove-rule") {
      const count = interaction.options.getInteger("warnings");
      const current = getAutoPunishConfig(interaction.guildId);
      const filtered = current.rules.filter(r => r.count !== count);

      if (filtered.length === current.rules.length) {
        return interaction.reply({
          content: `ℹ️ Không có mốc **${count} cảnh cáo** nào trong cấu hình.`,
          flags: MessageFlags.Ephemeral
        });
      }

      setAutoPunishConfig(interaction.guildId, {
        enabled: filtered.length > 0 ? current.enabled : false,
        rules: filtered
      });

      return interaction.reply({
        content: `🗑️ Đã xóa mốc **${count} cảnh cáo** khỏi Auto-Punish.`,
        flags: MessageFlags.Ephemeral
      });
    }

    if (sub === "off") {
      const current = getAutoPunishConfig(interaction.guildId);
      setAutoPunishConfig(interaction.guildId, {
        enabled: false,
        rules: current.rules
      });
      return interaction.reply({
        content: "🔕 Đã tắt Auto-Punish cho server này.",
        flags: MessageFlags.Ephemeral
      });
    }

    const cfg = getAutoPunishConfig(interaction.guildId);
    const rulesText = cfg.rules.length
      ? cfg.rules.map(r => `• **${r.count} cảnh cáo:** ${formatAutoPunishRule(r)}`).join("\n")
      : "Chưa có mốc nào. Dùng `/autopunish preset` hoặc `/autopunish set-rule` để thêm.";

    const embed = new EmbedBuilder()
      .setTitle("⚖️ Cấu hình Auto-Punish")
      .setDescription(
        `**Trạng thái:** ${cfg.enabled ? "🟢 Đang bật" : "🔴 Đang tắt"}\n\n${rulesText}`
      )
      .setColor(cfg.enabled ? "#57F287" : "#99AAB5")
      .setFooter({ text: brandFooter() })
      .setTimestamp();

    return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
  }
};
