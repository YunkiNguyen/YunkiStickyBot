# Graph Report - YunkiStickyBot  (2026-12-25)

## Corpus Check
- Corpus is ~40,217 words - fits in a single context window. You may not need a graph.

## Summary
- 451 nodes · 1377 edges · 14 communities
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 1 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- Community 0
- Community 1
- Community 2
- Community 3
- Community 4
- Community 5
- Community 6
- Community 7
- Community 8
- Community 9
- Community 10
- Community 11
- Community 12
- Community 13

## God Nodes (most connected - your core abstractions)
1. `discord.js` - 55 edges
2. `readJsonObject()` - 30 edges
3. `writeJsonObject()` - 29 edges
4. `sendModLog()` - 27 edges
5. `registerClientEvents()` - 26 edges
6. `buildContainerPayload()` - 22 edges
7. `brandFooter()` - 21 edges
8. `execute()` - 18 edges
9. `getPanel()` - 17 edges
10. `execute()` - 15 edges

## Surprising Connections (you probably didn't know these)
- `execute()` --calls--> `isValidMessageId()`  [EXTRACTED]
  commands/messages/msg.js → utils/giveawayStore.js
- `execute()` --calls--> `parseDuration()`  [EXTRACTED]
  commands/messages/schedule.js → utils/duration.js
- `autocomplete()` --calls--> `listPanels()`  [EXTRACTED]
  commands/messages/sticky.js → utils/panelStore.js
- `execute()` --calls--> `brandFooter()`  [EXTRACTED]
  commands/moderation/autopunish.js → config.js
- `execute()` --calls--> `sendModLog()`  [EXTRACTED]
  commands/moderation/clear.js → utils/modLog.js

## Import Cycles
- None detected.

## Communities (14 total, 0 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.07
Nodes (91): execute(), parseImageAttachment(), TEXT_CHANNEL_TYPES, autocomplete(), execute(), slugValue(), TEXT_CHANNEL_TYPES, autocomplete() (+83 more)

### Community 1 - "Community 1"
Cohesion: 0.08
Nodes (43): execute(), execute(), acquireProcessLock(), client, createDiscordClient(), __dirname, envFile, __filename (+35 more)

### Community 2 - "Community 2"
Cohesion: 0.11
Nodes (23): execute(), execute(), execute(), execute(), execute(), execute(), execute(), execute() (+15 more)

### Community 3 - "Community 3"
Cohesion: 0.14
Nodes (29): execute(), execute(), execute(), execute(), clearAfk(), FILE, getAfk(), handleAfkMessageCreate() (+21 more)

### Community 4 - "Community 4"
Cohesion: 0.13
Nodes (26): execute(), execute(), buildHelpPayload(), execute(), handleHelpSelect(), HELP_CATEGORIES, execute(), execute() (+18 more)

### Community 5 - "Community 5"
Cohesion: 0.11
Nodes (17): commands, __dirname, envFile, __filename, rest, validCommands, files, root (+9 more)

### Community 6 - "Community 6"
Cohesion: 0.16
Nodes (30): belongsToGuild(), execute(), markInteraction, buildGiveawayButtonRow(), clearTimer(), endGiveaway(), endingNow, fetchReactionUserIds() (+22 more)

### Community 7 - "Community 7"
Cohesion: 0.21
Nodes (18): execute(), execute(), execute(), formatAutoPunishRule(), DEFAULT_AUTO_PUNISH_RULES, FILE, getAutoPunishConfig(), getGuildSettings() (+10 more)

### Community 8 - "Community 8"
Cohesion: 0.11
Nodes (18): dependencies, discord.js@^14.28.1, @discordjs/voice@^0.19.2, sodium-native@^4.3.3, engines, node, main, name (+10 more)

### Community 9 - "Community 9"
Cohesion: 0.37
Nodes (15): execute(), buildTicketPanelPayload(), buildTicketWelcomePayload(), closeTicketChannel(), createTicketForMember(), handleTicketButton(), FILE, getTicketByChannel() (+7 more)

### Community 10 - "Community 10"
Cohesion: 0.36
Nodes (13): execute(), buildConfessionModal(), buildConfessionPanelPayload(), buildConfessionPostPayload(), handleConfessionButton(), handleConfessionModal(), addConfessionEntry(), FILE (+5 more)

### Community 11 - "Community 11"
Cohesion: 0.13
Nodes (14): jobs, test, name, on, pull_request, push, name, run (+6 more)

### Community 12 - "Community 12"
Cohesion: 0.17
Nodes (11): dependency-name, update-types, interval, updates, directory, ignore, labels, open-pull-requests-limit (+3 more)

### Community 13 - "Community 13"
Cohesion: 0.33
Nodes (5): description, header_pages, lang, theme, title

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `discord.js` connect `Community 2` to `Community 0`, `Community 1`, `Community 3`, `Community 4`, `Community 5`, `Community 6`, `Community 7`, `Community 8`, `Community 9`, `Community 10`?**
  _High betweenness centrality (0.343) - this node is a cross-community bridge._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.06548638873024938 - nodes in this community are weakly interconnected._
- **Why does `readJsonObject()` connect `Community 3` to `Community 0`, `Community 1`, `Community 2`, `Community 4`, `Community 5`, `Community 6`, `Community 7`, `Community 9`, `Community 10`?**
  _High betweenness centrality (0.043) - this node is a cross-community bridge._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.08144796380090498 - nodes in this community are weakly interconnected._
- **Why does `writeJsonObject()` connect `Community 3` to `Community 0`, `Community 1`, `Community 2`, `Community 4`, `Community 5`, `Community 6`, `Community 7`, `Community 9`, `Community 10`?**
  _High betweenness centrality (0.041) - this node is a cross-community bridge._
- **Should `Community 2` be split into smaller, more focused modules?**
  _Cohesion score 0.11193339500462535 - nodes in this community are weakly interconnected._
- **Should `Community 3` be split into smaller, more focused modules?**
  _Cohesion score 0.13968253968253969 - nodes in this community are weakly interconnected._