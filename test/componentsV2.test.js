import test from "node:test";
import assert from "node:assert/strict";
import fs from "fs";
import os from "os";
import path from "path";

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "yunki-v2-"));

const { ComponentType, MessageFlags } = await import("discord.js");
const {
  parseColorInput,
  parseEmojiInput,
  buildContainerPayload,
  buildRawJsonPayload
} = await import("../utils/componentsV2.js");
const { formatUptime } = await import("../utils/duration.js");
const { readJsonObject, writeJsonObject, dataFile, clearJsonCache } = await import(
  "../utils/jsonStore.js"
);
const { getMessagePreset, MESSAGE_PRESETS } = await import("../utils/messagePresets.js");
const { buildPlainTextPayload } = await import("../handlers/messageStudio.js");
const panelStore = await import("../utils/panelStore.js");
const stickyStore = await import("../utils/stickyStore.js");

test("parseColorInput parses hex, shorthand hex, presets, and rejects invalid", () => {
  assert.equal(parseColorInput("#FFFFFF"), 0xffffff);
  assert.equal(parseColorInput("5865F2"), 0x5865f2);
  assert.equal(parseColorInput("#0f0"), 0x00ff00);
  assert.equal(parseColorInput("cyan"), 0x38bdf8);
  assert.equal(parseColorInput(""), null);
  assert.throws(() => parseColorInput("not-a-color"));
});

test("parseEmojiInput handles unicode, custom, and animated emojis", () => {
  assert.deepEqual(parseEmojiInput("🛒"), { name: "🛒" });
  assert.deepEqual(parseEmojiInput("<:verified:123456789012345678>"), {
    animated: false,
    name: "verified",
    id: "123456789012345678"
  });
  assert.deepEqual(parseEmojiInput("<a:cat:123456789012345678>"), {
    animated: true,
    name: "cat",
    id: "123456789012345678"
  });
});

test("buildContainerPayload supports top, middle, and bottom image layouts + select menu", () => {
  const middlePayload = buildContainerPayload(
    {
      color: "#FFFFFF",
      title: "### 🛒 BẢNG GIÁ YUNKI STORE",
      divider: true,
      content: "• Mục 1\n• Mục 2",
      image: "https://example.com/banner.png",
      imagePosition: "middle",
      footer: "YUNKI STORE - https://discord.gg/your-server",
      buttons: [{ type: "link", label: "Mua hàng tại đây", url: "https://discord.gg/your-server" }],
      select: {
        placeholder: "Chọn gì chọn nhanh đi ><",
        options: [{ label: "Nitro", value: "nitro", description: "Giá ưu đãi" }]
      }
    },
    { guildId: "111", panelId: "bang-gia" }
  );

  assert.equal(Boolean(middlePayload.flags & MessageFlags.IsComponentsV2), true);
  const json = middlePayload.components[0].toJSON();
  assert.equal(json.type, ComponentType.Container);
  assert.equal(json.accent_color, 0xffffff);
  assert.deepEqual(
    json.components.map(c => c.type),
    [
      ComponentType.TextDisplay,
      ComponentType.Separator,
      ComponentType.TextDisplay,
      ComponentType.MediaGallery,
      ComponentType.TextDisplay,
      ComponentType.ActionRow,
      ComponentType.ActionRow
    ]
  );

  const topJson = buildContainerPayload({
    title: "# ƯU ĐÃI",
    content: "Chi tiết",
    image: "https://example.com/top.png",
    imagePosition: "top"
  }).components[0].toJSON();
  assert.equal(topJson.components[0].type, ComponentType.MediaGallery);

  const bottomJson = buildContainerPayload({
    title: "# TUYỂN NHÂN VIÊN",
    content: "Đoạn 1\n---\nĐoạn 2",
    image: "https://example.com/bottom.png",
    imagePosition: "bottom"
  }).components[0].toJSON();
  assert.equal(bottomJson.components.at(-1).type, ComponentType.MediaGallery);
  assert.equal(
    bottomJson.components.filter(c => c.type === ComponentType.Separator).length,
    2
  );
});

test("buildRawJsonPayload enforces Components V2 rules", () => {
  const containerOnly = buildRawJsonPayload({
    type: ComponentType.Container,
    components: [{ type: ComponentType.TextDisplay, content: "Hello" }]
  });
  assert.equal(Boolean(containerOnly.flags & MessageFlags.IsComponentsV2), true);
  assert.equal(containerOnly.components.length, 1);

  assert.throws(() =>
    buildRawJsonPayload({
      flags: MessageFlags.IsComponentsV2,
      content: "Not allowed",
      components: [{ type: ComponentType.TextDisplay, content: "Hello" }]
    })
  );
});

test("jsonStore cache isolates reads from external mutations", () => {
  const file = dataFile("cache-check.json");
  clearJsonCache(file);
  writeJsonObject(file, { a: { count: 1 } });

  const first = readJsonObject(file, "TEST");
  first.a.count = 999;

  const second = readJsonObject(file, "TEST");
  assert.equal(second.a.count, 1);
});

test("panelStore and stickyStore CRUD operations work cleanly", () => {
  const saved = panelStore.savePanel("guild-1", "bang-gia", {
    title: "Bảng giá",
    content: "Nội dung"
  });
  assert.equal(saved.id, "bang-gia");
  assert.equal(panelStore.listPanels("guild-1").length, 1);
  assert.equal(panelStore.getPanel("guild-1", "bang-gia").title, "Bảng giá");
  assert.equal(panelStore.deletePanel("guild-1", "bang-gia"), true);
  assert.equal(panelStore.getPanel("guild-1", "bang-gia"), null);

  stickyStore.setSticky("chan-1", { guildId: "guild-1", panelId: "bang-gia", cooldownMs: 8000 });
  assert.equal(stickyStore.listGuildStickies("guild-1").length, 1);
  assert.equal(stickyStore.removeSticky("chan-1"), true);
  assert.equal(stickyStore.getSticky("chan-1"), null);
});

test("formatUptime formats seconds concisely", () => {
  assert.equal(formatUptime(0), "0s");
  assert.equal(formatUptime(3661), "1h 1m 1s");
  assert.equal(formatUptime(90000), "1d 1h");
});

test("allowPing controls allowedMentions on container and raw payloads", () => {
  const silent = buildContainerPayload({ title: "Hi", content: "@everyone" });
  assert.equal(silent.allowedMentions, undefined);

  const loud = buildContainerPayload({ title: "Hi", content: "@everyone" }, { allowPing: true });
  assert.deepEqual(loud.allowedMentions, { parse: ["users", "roles", "everyone"] });

  const rawLoud = buildRawJsonPayload(
    { type: ComponentType.Container, components: [{ type: ComponentType.TextDisplay, content: "@here" }] },
    { allowPing: true }
  );
  assert.deepEqual(rawLoud.allowedMentions, { parse: ["users", "roles", "everyone"] });
});

test("built-in message presets build valid Components V2 payloads", () => {
  for (const id of Object.keys(MESSAGE_PRESETS)) {
    const preset = getMessagePreset(id);
    assert.ok(preset);
    const payload = buildContainerPayload(preset, { guildId: "1", panelId: id });
    assert.equal(Boolean(payload.flags & MessageFlags.IsComponentsV2), true);
  }
  assert.equal(getMessagePreset("missing"), null);
});

test("buildPlainTextPayload supports text, attachments, replyToId, and allowPing", () => {
  assert.throws(() => buildPlainTextPayload({ content: "   " }));
  assert.throws(() => buildPlainTextPayload({ content: "a".repeat(2001) }));

  const basic = buildPlainTextPayload({ content: "Chúc mừng năm mới!" });
  assert.equal(basic.content, "Chúc mừng năm mới!");
  assert.deepEqual(basic.allowedMentions, { parse: [] });
  assert.equal(basic.files, undefined);
  assert.equal(basic.reply, undefined);

  const full = buildPlainTextPayload({
    content: "Ping @everyone",
    attachment: { url: "https://example.com/a.gif", name: "a.gif" },
    replyToId: "123456789012345678",
    allowPing: true
  });
  assert.equal(full.content, "Ping @everyone");
  assert.deepEqual(full.allowedMentions, { parse: ["everyone", "users", "roles"] });
  assert.equal(full.files.length, 1);
  assert.deepEqual(full.reply, {
    messageReference: "123456789012345678",
    failIfNotExists: false
  });
});
