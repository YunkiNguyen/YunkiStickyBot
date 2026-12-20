import test from "node:test";
import assert from "node:assert/strict";
import fs from "fs";
import os from "os";
import path from "path";

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "yunki-comm-"));

const guildSettings = await import("../utils/guildSettingsStore.js");
const scheduleStore = await import("../utils/scheduleStore.js");
const backupService = await import("../utils/backupService.js");
const autoPunish = await import("../utils/autoPunish.js");
const confessionStore = await import("../utils/confessionStore.js");
const { buildConfessionPostPayload } = await import("../handlers/confessionHandler.js");
const { buildWelcomePayload, formatWelcomeText } = await import("../utils/welcomeService.js");
const { buildGiveawayButtonRow } = await import("../utils/giveawayService.js");
const ticketStore = await import("../utils/ticketStore.js");
const suggestStore = await import("../utils/suggestStore.js");
const { buildSuggestionPayload } = await import("../handlers/suggestHandler.js");
const afkStore = await import("../utils/afkStore.js");
const { writeJsonObject, readJsonObject, dataFile } = await import("../utils/jsonStore.js");
const { buildContainerPayload } = await import("../utils/componentsV2.js");
const { buildHelpPayload, HELP_CATEGORIES } = await import("../commands/utility/help.js");
const { ComponentType, MessageFlags } = await import("discord.js");

test("guildSettingsStore saves and clears modLogChannelId per guild", () => {
  assert.equal(guildSettings.getModLogChannelId("g1"), null);
  guildSettings.setModLogChannelId("g1", "123456789012345678");
  assert.equal(guildSettings.getModLogChannelId("g1"), "123456789012345678");
  guildSettings.setModLogChannelId("g1", null);
  assert.equal(guildSettings.getModLogChannelId("g1"), null);
});

test("scheduleStore CRUD lists sorted pending schedules", () => {
  scheduleStore.setSchedule("s2", { guildId: "g1", channelId: "c1", sendAt: 2000 });
  scheduleStore.setSchedule("s1", { guildId: "g1", channelId: "c1", sendAt: 1000 });
  scheduleStore.setSchedule("s3", { guildId: "g2", channelId: "c2", sendAt: 500 });

  const list = scheduleStore.listGuildSchedules("g1");
  assert.deepEqual(
    list.map(x => x.id),
    ["s1", "s2"]
  );

  assert.equal(scheduleStore.removeSchedule("s1"), true);
  assert.equal(scheduleStore.getSchedule("s1"), null);
});

test("self-role button renders inside Components V2 container", () => {
  const payload = buildContainerPayload(
    {
      title: "### Nhận Role",
      content: "Bấm nút bên dưới để nhận role thông báo",
      buttons: [
        {
          type: "role",
          id: "role_999",
          roleId: "999",
          label: "Thông Báo",
          style: "primary",
          emoji: "🔔"
        }
      ]
    },
    { guildId: "111", panelId: "roles" }
  );

  const json = payload.components[0].toJSON();
  const row = json.components.find(c => c.type === ComponentType.ActionRow);
  assert.ok(row);
  assert.equal(row.components[0].custom_id, "yunki:panel:btn:111:roles:role_999");
});

test("help categories build valid Components V2 payloads within Discord text limits", () => {
  for (const id of Object.keys(HELP_CATEGORIES)) {
    const payload = buildHelpPayload(id, { ephemeral: true });
    assert.equal(Boolean(payload.flags & MessageFlags.IsComponentsV2), true);
    const json = payload.components[0].toJSON();
    const totalChars = json.components
      .filter(c => c.type === ComponentType.TextDisplay)
      .reduce((sum, c) => sum + c.content.length, 0);
    assert.ok(totalChars > 0 && totalChars <= 4000, `${id} text length=${totalChars}`);
  }
});

test("autoPunish stores sorted rules and matches exact warning count", () => {
  guildSettings.setAutoPunishConfig("g-ap", {
    enabled: true,
    rules: [
      { count: 5, action: "kick" },
      { count: 3, action: "timeout", durationMinutes: 10 }
    ]
  });

  const cfg = guildSettings.getAutoPunishConfig("g-ap");
  assert.equal(cfg.enabled, true);
  assert.deepEqual(
    cfg.rules.map(r => r.count),
    [3, 5]
  );

  const match3 = autoPunish.findMatchingAutoPunishRule("g-ap", 3);
  assert.equal(match3.action, "timeout");
  assert.equal(autoPunish.formatAutoPunishRule(match3), "Timeout **10 phút**");
  assert.equal(autoPunish.findMatchingAutoPunishRule("g-ap", 4), null);
});

test("backupService creates and restores allowed JSON stores safely", () => {
  writeJsonObject(dataFile("panels.json"), { g1: { p1: { title: "Test" } } });
  const bundle = backupService.createBackupBundle();
  assert.ok(bundle.files["panels.json"]);

  // Overwrite and restore from bundle
  writeJsonObject(dataFile("panels.json"), {});
  const res = backupService.restoreBackupBundle(JSON.stringify(bundle));
  assert.ok(res.restored.includes("panels.json"));
  assert.deepEqual(readJsonObject(dataFile("panels.json"), "TEST"), {
    g1: { p1: { title: "Test" } }
  });

  assert.throws(() => backupService.restoreBackupBundle({ files: { "../evil.json": {} } }));
});

test("confessionStore tracks counter, entries, and like toggles", () => {
  confessionStore.setConfessionConfig("g-cfs", { enabled: true, channelId: "c1" });
  const entry = confessionStore.addConfessionEntry("g-cfs", {
    authorId: "u1",
    messageId: "m1",
    topic: "Góp ý"
  });
  assert.equal(entry.number, 1);

  const like1 = confessionStore.toggleConfessionLike("g-cfs", 1, "u2");
  assert.deepEqual({ liked: like1.liked, count: like1.count }, { liked: true, count: 1 });

  const like2 = confessionStore.toggleConfessionLike("g-cfs", 1, "u2");
  assert.deepEqual({ liked: like2.liked, count: like2.count }, { liked: false, count: 0 });

  const post = buildConfessionPostPayload({
    guildId: "g-cfs",
    number: 1,
    topic: "Góp ý",
    content: "Nội dung ẩn danh"
  });
  assert.equal(Boolean(post.flags & MessageFlags.IsComponentsV2), true);
});

test("welcomeService formats placeholders and builds Components V2 card", () => {
  const fakeMember = {
    id: "42",
    displayName: "Yunki",
    user: { username: "yunki", displayAvatarURL: () => "https://cdn.discordapp.com/embed/avatars/0.png" },
    guild: { id: "g-w", name: "Community", memberCount: 150 }
  };

  assert.equal(formatWelcomeText("Hi {user} in {server} #{memberCount}", fakeMember), "Hi <@42> in Community #150");
  const payload = buildWelcomePayload(fakeMember);
  assert.equal(Boolean(payload.flags & MessageFlags.IsComponentsV2), true);
});

test("giveaway button row renders participant count and disabled state", () => {
  const active = buildGiveawayButtonRow(5, false).toJSON();
  assert.equal(active.components[0].label, "Tham gia (5)");
  assert.equal(active.components[0].disabled, false);

  const ended = buildGiveawayButtonRow(5, true).toJSON();
  assert.equal(ended.components[0].disabled, true);
});

test("ticketStore registers and removes open tickets", () => {
  ticketStore.setTicketConfig("g-tk", { enabled: true });
  const t = ticketStore.registerOpenTicket("g-tk", { channelId: "c-1", ownerId: "u-1" });
  assert.equal(t.number, 1);
  assert.equal(ticketStore.getUserOpenTicket("g-tk", "u-1").channelId, "c-1");

  const removed = ticketStore.removeOpenTicket("g-tk", "c-1");
  assert.equal(removed.ownerId, "u-1");
  assert.equal(ticketStore.getUserOpenTicket("g-tk", "u-1"), null);
});

test("suggestStore handles voting, switching sides, and approval status", () => {
  suggestStore.setSuggestConfig("g-sg", { enabled: true, channelId: "c-sg" });
  const entry = suggestStore.addSuggestionEntry("g-sg", {
    authorId: "u-1",
    messageId: "m-1",
    title: "Thêm event cuối tuần",
    content: "Tổ chức mini game tối thứ 7"
  });
  assert.equal(entry.number, 1);

  const v1 = suggestStore.voteSuggestion("g-sg", 1, "u-2", "up");
  assert.deepEqual({ up: v1.upCount, down: v1.downCount }, { up: 1, down: 0 });

  const v2 = suggestStore.voteSuggestion("g-sg", 1, "u-2", "down");
  assert.deepEqual({ up: v2.upCount, down: v2.downCount }, { up: 0, down: 1 });

  const approved = suggestStore.setSuggestionStatus("g-sg", 1, "approved", "mod-1");
  assert.equal(approved.status, "approved");

  const payload = buildSuggestionPayload({
    guildId: "g-sg",
    number: 1,
    authorId: "u-1",
    title: entry.title,
    content: entry.content,
    status: "approved",
    upCount: 0,
    downCount: 1,
    reviewedBy: "mod-1"
  });
  assert.equal(Boolean(payload.flags & MessageFlags.IsComponentsV2), true);
});

test("afkStore sets and clears AFK status per guild/user", () => {
  afkStore.setAfk("g-afk", "u-1", "Đi ăn cơm");
  assert.equal(afkStore.getAfk("g-afk", "u-1").reason, "Đi ăn cơm");
  const cleared = afkStore.clearAfk("g-afk", "u-1");
  assert.equal(cleared.reason, "Đi ăn cơm");
  assert.equal(afkStore.getAfk("g-afk", "u-1"), null);
});
