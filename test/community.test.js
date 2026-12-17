import test from "node:test";
import assert from "node:assert/strict";
import fs from "fs";
import os from "os";
import path from "path";

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "yunki-comm-"));

const guildSettings = await import("../utils/guildSettingsStore.js");
const scheduleStore = await import("../utils/scheduleStore.js");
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
