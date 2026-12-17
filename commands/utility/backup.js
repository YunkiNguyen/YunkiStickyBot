import fs from "fs";
import path from "path";
import {
  AttachmentBuilder,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder
} from "discord.js";
import { DATA_DIR } from "../../utils/jsonStore.js";

export default {
  data: new SlashCommandBuilder()
    .setName("backup")
    .setDescription("Sao lưu toàn bộ dữ liệu JSON của bot (chỉ Bot Owner).")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  async execute(interaction) {
    const ownerId = process.env.BOT_OWNER_ID;
    if (!ownerId || interaction.user.id !== ownerId) {
      return interaction.reply({
        content: "❌ Chỉ Bot Owner (`BOT_OWNER_ID`) mới có thể sử dụng lệnh này.",
        flags: MessageFlags.Ephemeral
      });
    }

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    if (!fs.existsSync(DATA_DIR)) {
      return interaction.editReply({ content: "📭 Thư mục dữ liệu hiện đang trống." });
    }

    const jsonFiles = fs
      .readdirSync(DATA_DIR)
      .filter(name => name.endsWith(".json"))
      .slice(0, 10);

    if (jsonFiles.length === 0) {
      return interaction.editReply({ content: "📭 Không có file `.json` nào để sao lưu." });
    }

    const attachments = jsonFiles.map(name => {
      const content = fs.readFileSync(path.join(DATA_DIR, name));
      return new AttachmentBuilder(content, { name });
    });

    return interaction.editReply({
      content: `💾 Đã xuất **${attachments.length}** file dữ liệu từ \`DATA_DIR\` (${new Date().toISOString()}):`,
      files: attachments
    });
  }
};
