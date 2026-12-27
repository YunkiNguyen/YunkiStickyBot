import readline from "readline";
import { ChannelType, PermissionFlagsBits } from "discord.js";
import { buildContainerPayload } from "./componentsV2.js";

/**
 * Lắng nghe lệnh nhập từ Wispbyte Console (stdin) để điều khiển bot gửi tin nhắn trực tiếp.
 * Các lệnh hỗ trợ:
 * - channels
 * - say <channelId> <nội dung>
 * - saybox <channelId> <tiêu đề> | <nội dung>
 * - help
 */
export function attachConsoleCommandHandler(getClient) {
  if (!process.stdin || process.stdin.destroyed) return null;

  const rl = readline.createInterface({
    input: process.stdin,
    terminal: false
  });

  rl.on("line", async (rawLine) => {
    const line = String(rawLine || "").trim();
    if (!line) return;

    const client = typeof getClient === "function" ? getClient() : getClient;
    if (!client?.isReady?.()) {
      console.log("[CONSOLE] Bot chưa sẵn sàng (chưa login Discord).");
      return;
    }

    const spaceIdx = line.indexOf(" ");
    const cmd = (spaceIdx === -1 ? line : line.slice(0, spaceIdx)).toLowerCase();
    const rest = spaceIdx === -1 ? "" : line.slice(spaceIdx + 1).trim();

    if (cmd === "help") {
      console.log(
        "[CONSOLE HELP]\n" +
        "  channels                          -> Liệt kê server & ID kênh text\n" +
        "  say <channelId> <text>            -> Gửi tin nhắn thường (dùng \\n để xuống dòng)\n" +
        "  saybox <channelId> <title> | <body> -> Gửi khung Components V2"
      );
      return;
    }

    if (cmd === "channels") {
      for (const guild of client.guilds.cache.values()) {
        console.log(`=== ${guild.name} (${guild.id}) ===`);
        for (const ch of guild.channels.cache.values()) {
          if (
            ch.type === ChannelType.GuildText ||
            ch.type === ChannelType.GuildAnnouncement
          ) {
            console.log(`  #${ch.name} -> ${ch.id}`);
          }
        }
      }
      return;
    }

    if (cmd === "say" || cmd === "saybox") {
      const firstSpace = rest.indexOf(" ");
      if (firstSpace === -1) {
        console.log(`[CONSOLE] Cú pháp: ${cmd} <channelId> <nội dung>`);
        return;
      }

      const channelId = rest.slice(0, firstSpace).trim();
      const bodyRaw = rest.slice(firstSpace + 1).trim().replaceAll("\\n", "\n");

      if (!/^\d{17,20}$/.test(channelId) || !bodyRaw) {
        console.log("[CONSOLE] Channel ID hoặc nội dung không hợp lệ.");
        return;
      }

      try {
        const channel = await client.channels.fetch(channelId).catch(() => null);
        if (!channel || !channel.isTextBased()) {
          console.log(`[CONSOLE] Không tìm thấy kênh văn bản: ${channelId}`);
          return;
        }

        const me = channel.guild?.members?.me;
        const perms = me ? channel.permissionsFor(me) : null;
        const sendPerm = channel.isThread?.()
          ? PermissionFlagsBits.SendMessagesInThreads
          : PermissionFlagsBits.SendMessages;

        if (!perms?.has([PermissionFlagsBits.ViewChannel, sendPerm])) {
          console.log(`[CONSOLE] Bot thiếu quyền gửi tin nhắn ở #${channel.name || channelId}`);
          return;
        }

        if (cmd === "say") {
          const sent = await channel.send({ content: bodyRaw });
          console.log(`[CONSOLE] Đã gửi tin nhắn tới #${channel.name || channelId} (${sent.id})`);
          return;
        }

        const sepIdx = bodyRaw.indexOf("|");
        const title = sepIdx === -1 ? "" : bodyRaw.slice(0, sepIdx).trim();
        const content = sepIdx === -1 ? bodyRaw : bodyRaw.slice(sepIdx + 1).trim();

        const payload = buildContainerPayload({
          color: "#5865F2",
          title,
          divider: Boolean(title),
          content
        });
        const sent = await channel.send(payload);
        console.log(`[CONSOLE] Đã gửi Components V2 tới #${channel.name || channelId} (${sent.id})`);
      } catch (error) {
        console.error("[CONSOLE SEND ERROR]", error?.message || error);
      }
    }
  });

  rl.on("error", () => {});
  return rl;
}
