import {
  ActivityType,
  Client,
  Collection,
  Events,
  GatewayIntentBits,
  Options
} from "discord.js";
import { getVoiceConnection, VoiceConnectionStatus } from "@discordjs/voice";

import fs from "fs";
import os from "os";
import path from "path";
import http from "http";
import { fileURLToPath } from "url";

import {
  joinSavedVoiceChannel,
  scheduleFastRejoin,
  isVoiceRecovering
} from "./utils/voiceConnection.js";
import { loadVoice, getVoiceChannel } from "./utils/voiceStore.js";
import { resumeGiveaways, handleGiveawayButton } from "./utils/giveawayService.js";
import { DATA_DIR } from "./utils/jsonStore.js";
import { describeHealth, describeLiveness } from "./utils/health.js";
import { cmdlineLooksLikeBot, readProcessCmdline } from "./utils/processLock.js";
import { collectCommandModules } from "./utils/commandLoader.js";
import { syncCommandsIfNeeded } from "./utils/commandSync.js";
import { replyEphemeral } from "./utils/interaction.js";
import {
  clearStickyRuntime,
  handleStickyMessageCreate,
  handleStickyMessageDelete,
  verifyStickiesOnStartup
} from "./utils/stickyService.js";
import {
  clearAllScheduleTimers,
  resumeSchedules
} from "./utils/scheduleService.js";
import {
  startAutoBackupLoop,
  stopAutoBackupLoop
} from "./utils/backupService.js";
import { attachConsoleCommandHandler } from "./utils/consoleCommands.js";
import config from "./config.js";
import {
  handleMessageStudioButton,
  handleMessageStudioModal,
  handleMessageStudioSelect
} from "./handlers/messageStudio.js";
import {
  handleConfessionButton,
  handleConfessionModal
} from "./handlers/confessionHandler.js";
import { handleTicketButton } from "./handlers/ticketHandler.js";
import {
  handleSuggestButton,
  handleSuggestModal
} from "./handlers/suggestHandler.js";
import { handleAfkMessageCreate } from "./utils/afkStore.js";
import { handleGuildMemberWelcome } from "./utils/welcomeService.js";
import { handleHelpSelect } from "./commands/utility/help.js";

// =====================================================
// PATH & ENV
// =====================================================

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const envFile = path.join(__dirname, ".env");
if (typeof process.loadEnvFile === "function" && fs.existsSync(envFile)) {
  try {
    process.loadEnvFile(envFile);
  } catch {}
}

// =====================================================
// CONFIG
// =====================================================

const PORT = Number(process.env.PORT || process.env.SERVER_PORT) || 3001;
const HEALTH_ENABLED = process.env.DISABLE_HEALTH_SERVER !== "1";

// =====================================================
// PROCESS LOCK - YUNKI BOT
// =====================================================

const LOCK_FILE = path.join(__dirname, ".yunki-bot.lock");

function isProcessRunning(pid) {
  if (!pid || pid === process.pid) {
    return false;
  }

  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    if (error.code === "EPERM") {
      return true;
    }
    return false;
  }
}

function isOurBotProcess(pid) {
  if (!isProcessRunning(pid)) return false;

  const cmdline = readProcessCmdline(pid);
  // Không đọc được /proc: giữ hành vi cũ (PID còn sống thì coi là đang chạy).
  if (cmdline == null) return true;
  return cmdlineLooksLikeBot(cmdline);
}

function acquireProcessLock() {
  if (fs.existsSync(LOCK_FILE)) {
    try {
      const raw = fs.readFileSync(LOCK_FILE, "utf8");
      const oldLock = JSON.parse(raw);

      const sameHost = oldLock?.host === os.hostname();

      if (oldLock && oldLock.pid && oldLock.pid !== process.pid) {
        if (sameHost && isOurBotProcess(oldLock.pid)) {
          console.error("");
          console.error("========================================");
          console.error("       YUNKI BOT ALREADY RUNNING");
          console.error("========================================");
          console.error(`PID đang chạy: ${oldLock.pid}`);
          console.error(`PID hiện tại: ${process.pid}`);
          console.error(`Started: ${oldLock.startedAt || "Unknown"}`);
          console.error("Không khởi động thêm process.");
          console.error("========================================");
          console.error("");
          process.exit(1);
        }

        console.log(`STALE LOCK FOUND: PID ${oldLock.pid}`);
        try {
          fs.unlinkSync(LOCK_FILE);
        } catch {}
      }
    } catch {
      console.log("INVALID LOCK FILE - REMOVING...");
      try {
        fs.unlinkSync(LOCK_FILE);
      } catch {}
    }
  }

  try {
    fs.writeFileSync(
      LOCK_FILE,
      JSON.stringify(
        {
          pid: process.pid,
          host: os.hostname(),
          startedAt: new Date().toISOString()
        },
        null,
        2
      ),
      {
        encoding: "utf8",
        flag: "wx"
      }
    );
    console.log(`PROCESS LOCK ACQUIRED: PID ${process.pid}`);
  } catch (error) {
    if (error.code === "EEXIST") {
      console.error("");
      console.error("YUNKI BOT IS ALREADY STARTING/RUNNING.");
      console.error("Process hiện tại sẽ tự thoát.");
      console.error("");
      process.exit(1);
    }
    throw error;
  }
}

function releaseProcessLock() {
  try {
    if (!fs.existsSync(LOCK_FILE)) return;
    const raw = fs.readFileSync(LOCK_FILE, "utf8");
    const lock = JSON.parse(raw);
    if (lock?.pid === process.pid) {
      fs.unlinkSync(LOCK_FILE);
      console.log("PROCESS LOCK RELEASED");
    }
  } catch {
    // ignore
  }
}

acquireProcessLock();
process.once("exit", releaseProcessLock);

if (!process.env.DATA_DIR && process.env.REPL_ID) {
  console.warn("");
  console.warn("CẢNH BÁO: chưa đặt DATA_DIR.");
  console.warn(`Dữ liệu đang nằm ở ${DATA_DIR} và có thể mất khi publish lại.`);
  console.warn("Hãy chạy Reserved VM (không Autoscale) và trỏ DATA_DIR tới ổ bền.");
  console.warn("");
} else {
  console.log(`DATA DIR: ${DATA_DIR}`);
}

let discordReady = false;
let shuttingDown = false;
let consoleRl = null;

process.on("unhandledRejection", (reason) => {
  console.error("UNHANDLED REJECTION:", reason);
});

process.on("uncaughtException", (error) => {
  console.error("UNCAUGHT EXCEPTION:", error);
  releaseProcessLock();
  process.exit(1);
});

function shutdownGracefully(signal) {
  if (shuttingDown) return;
  shuttingDown = true;

  console.log(`\n${signal}: SHUTTING DOWN YUNKI BOT...`);
  clearStickyRuntime();
  clearAllScheduleTimers();
  stopAutoBackupLoop();
  consoleRl?.close?.();

  const forceExitTimer = setTimeout(() => {
    releaseProcessLock();
    process.exit(0);
  }, 4_000);
  forceExitTimer.unref?.();

  Promise.allSettled([
    new Promise(resolve => {
      if (healthServer?.listening) {
        healthServer.close(() => resolve());
      } else {
        resolve();
      }
    }),
    typeof client !== "undefined" ? client.destroy() : Promise.resolve()
  ]).finally(() => {
    clearTimeout(forceExitTimer);
    releaseProcessLock();
    process.exit(0);
  });
}

process.once("SIGINT", () => shutdownGracefully("SIGINT"));
process.once("SIGTERM", () => shutdownGracefully("SIGTERM"));

// =====================================================
// HEALTH SERVER
// =====================================================

const healthServer = HEALTH_ENABLED
  ? http.createServer((req, res) => {
      const url = req.url?.split("?")[0];

      if (url === "/live") {
        const live = describeLiveness();
        res.writeHead(live.statusCode, {
          "Content-Type": "text/plain; charset=utf-8"
        });
        res.end(live.body);
        return;
      }

      if (url === "/" || url === "/healthz" || url === "/ready") {
        const health = describeHealth(discordReady);
        res.writeHead(health.statusCode, {
          "Content-Type": "text/plain; charset=utf-8"
        });
        res.end(health.body);
        return;
      }

      res.writeHead(404, {
        "Content-Type": "text/plain; charset=utf-8"
      });
      res.end("Not Found");
    })
  : null;

if (healthServer) {
  healthServer.on("error", (error) => {
    console.error("HEALTH SERVER ERROR:");
    console.error(error);
    if (error.code === "EADDRINUSE") {
      console.error(`Port ${PORT} đang được sử dụng.`);
    }
  });

  healthServer.listen(PORT, "0.0.0.0", () => {
    console.log(`HEALTH SERVER: http://0.0.0.0:${PORT}`);
  });
}

// =====================================================
// CLIENT (tối ưu RAM chạy 24/7 với cache limits & sweepers)
// =====================================================

function createDiscordClient(includeMemberIntent = true) {
  const intents = [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildMessages
  ];
  if (includeMemberIntent) {
    intents.push(GatewayIntentBits.GuildMembers);
  }

  const c = new Client({
    intents,
    allowedMentions: { parse: ["users"], repliedUser: false },
    makeCache: Options.cacheWithLimits({
      ...Options.DefaultMakeCacheSettings,
      MessageManager: 40,
      ReactionManager: 20,
      GuildBanManager: 0,
      GuildInviteManager: 0,
      GuildScheduledEventManager: 0,
      PresenceManager: 0
    }),
    sweepers: {
      ...Options.DefaultSweeperSettings,
      messages: {
        interval: 1800,
        lifetime: 900
      },
      threads: {
        interval: 3600,
        lifetime: 3600
      }
    }
  });

  c.hasMemberIntent = includeMemberIntent;
  c.commands = new Collection();
  return c;
}

let client = createDiscordClient(true);

// =====================================================
// COMMAND LOADER
// =====================================================

async function loadCommands(directory) {
  if (!fs.existsSync(directory)) {
    console.log("COMMANDS DIRECTORY NOT FOUND");
    return;
  }

  let modules = [];
  try {
    modules = await collectCommandModules(directory);
  } catch (error) {
    console.error("FAILED TO SCAN COMMANDS DIRECTORY", error);
    return;
  }

  for (const { fullPath, command } of modules) {
    if (!command || !command.data || !command.execute) {
      console.log(`INVALID COMMAND: ${fullPath}`);
      continue;
    }

    client.commands.set(command.data.name, command);
    console.log(`LOADED COMMAND: /${command.data.name}`);
  }
}

async function resumeVoiceConnections() {
  try {
    const entries = Object.entries(loadVoice());

    console.log(`CHECKING VOICE CHANNELS: ${entries.length}`);

    await Promise.allSettled(
      entries.map(([guildId, channelId]) =>
        joinSavedVoiceChannel(client, guildId, channelId, "AUTO")
      )
    );
  } catch (error) {
    console.error("FAILED TO RESUME VOICE CONNECTIONS", error);
  }
}

// =====================================================
// REGISTER EVENTS & START BOT
// =====================================================

function registerClientEvents(targetClient) {
  targetClient.once(Events.ClientReady, async (readyClient) => {
    discordReady = true;
    console.log("");
    console.log("========================================");
    console.log("          YUNKI BOT ONLINE");
    console.log("========================================");
    console.log(`BOT: ${readyClient.user.tag}`);
    console.log(`SERVERS: ${readyClient.guilds.cache.size}`);
    console.log(`PING: ${readyClient.ws.ping} ms`);
    console.log(`COMMANDS: ${targetClient.commands.size}`);
    console.log(`HEALTH PORT: ${PORT}`);
    console.log(`PROCESS PID: ${process.pid}`);
    console.log("========================================");
    console.log("");

    readyClient.user?.setActivity(`/help • ${config.brand}`, {
      type: ActivityType.Listening
    });

    if (process.env.AUTO_DEPLOY_COMMANDS !== "0") {
      syncCommandsIfNeeded({
        token: process.env.DISCORD_TOKEN,
        commandsIterable: targetClient.commands.values()
      })
        .then((res) => {
          if (res.synced) {
            console.log(
              `SLASH COMMANDS SYNCED: ${res.count} commands` +
                (res.clearedGuilds ? " (cleared duplicate guild commands)" : "")
            );
          }
        })
        .catch((error) => {
          console.error("AUTO DEPLOY COMMANDS ERROR:", error);
        });
    }

    await resumeGiveaways(targetClient);
    await resumeSchedules(targetClient);
    await resumeVoiceConnections();
    await verifyStickiesOnStartup(targetClient);
    startAutoBackupLoop(targetClient);
  });

  targetClient.on(Events.ShardReady, () => {
    discordReady = true;
  });

  targetClient.on(Events.ShardResume, () => {
    discordReady = true;
  });

  targetClient.on(Events.ShardDisconnect, () => {
    discordReady = false;
    console.warn("DISCORD SHARD DISCONNECTED — /healthz sẽ trả 503 cho đến khi kết nối lại.");
  });

  targetClient.on(Events.VoiceStateUpdate, (oldState, newState) => {
    try {
      if (!targetClient.user) return;
      if (oldState.id !== targetClient.user.id) return;
      if (!(oldState.channelId && !newState.channelId)) return;

      const guildId = oldState.guild.id;
      if (!getVoiceChannel(guildId)) return;

      setTimeout(() => {
        if (!getVoiceChannel(guildId)) return;
        if (isVoiceRecovering(guildId)) return;

        const me = oldState.guild.members.me;
        if (me?.voice?.channelId) return;

        const existing = getVoiceConnection(guildId);
        const stillUp = [
          VoiceConnectionStatus.Signalling,
          VoiceConnectionStatus.Connecting,
          VoiceConnectionStatus.Ready
        ];

        if (existing && stillUp.includes(existing.state.status)) return;

        console.log(`BOT DISCONNECTED FROM VOICE: ${oldState.guild.name} -> rejoin`);
        scheduleFastRejoin(guildId, targetClient, 300);
      }, 2_500);
    } catch (error) {
      console.error("VOICE STATE UPDATE ERROR", error);
    }
  });

  targetClient.on(Events.Error, (error) => {
    console.error("DISCORD CLIENT ERROR");
    console.error(error);
  });

  targetClient.on(Events.Warn, (message) => {
    console.warn(`DISCORD WARNING: ${message}`);
  });

  targetClient.on(Events.GuildMemberAdd, (member) => {
    handleGuildMemberWelcome(member).catch((error) => {
      console.error("WELCOME MEMBER ADD ERROR:", error);
    });
  });

  targetClient.on(Events.MessageCreate, (message) => {
    try {
      handleStickyMessageCreate(message, targetClient);
    } catch (error) {
      console.error("STICKY MESSAGE CREATE ERROR:", error);
    }
    handleAfkMessageCreate(message, targetClient).catch((error) => {
      console.error("AFK MESSAGE CREATE ERROR:", error);
    });
  });

  targetClient.on(Events.MessageDelete, (message) => {
    try {
      handleStickyMessageDelete(message, targetClient);
    } catch (error) {
      console.error("STICKY MESSAGE DELETE ERROR:", error);
    }
  });

  targetClient.on(Events.InteractionCreate, async (interaction) => {
    if (interaction.isAutocomplete()) {
      const command = targetClient.commands.get(interaction.commandName);
      if (command?.autocomplete) {
        try {
          await command.autocomplete(interaction, targetClient);
        } catch (error) {
          console.error(`AUTOCOMPLETE ERROR: /${interaction.commandName}`, error);
        }
      }
      return;
    }

    if (interaction.isStringSelectMenu()) {
      try {
        if (await handleHelpSelect(interaction)) return;
        await handleMessageStudioSelect(interaction);
      } catch (error) {
        console.error("SELECT MENU ERROR:", error);
      }
      return;
    }

    if (interaction.isButton()) {
      try {
        if (await handleGiveawayButton(interaction)) return;
        if (await handleTicketButton(interaction)) return;
        if (await handleSuggestButton(interaction)) return;
        if (await handleConfessionButton(interaction)) return;
        await handleMessageStudioButton(interaction);
      } catch (error) {
        console.error("BUTTON INTERACTION ERROR:", error);
      }
      return;
    }

    if (interaction.isModalSubmit()) {
      try {
        if (await handleSuggestModal(interaction, targetClient)) return;
        if (await handleConfessionModal(interaction, targetClient)) return;
        await handleMessageStudioModal(interaction, targetClient);
      } catch (error) {
        console.error("MODAL SUBMIT ERROR:", error);
        await replyEphemeral(interaction, "❌ Đã xảy ra lỗi khi xử lý biểu mẫu.").catch(() => {});
      }
      return;
    }

    if (!interaction.isChatInputCommand()) return;

    const command = targetClient.commands.get(interaction.commandName);

    if (!command) {
      console.log(`COMMAND NOT FOUND: /${interaction.commandName}`);
      await replyEphemeral(interaction, "❌ Command này chưa được tải.").catch(() => {});
      return;
    }

    console.log(
      `COMMAND: /${interaction.commandName} | USER: ${interaction.user.tag} | ID: ${interaction.id}`
    );

    try {
      await command.execute(interaction, targetClient);
    } catch (error) {
      console.error(`COMMAND ERROR: /${interaction.commandName}`);
      console.error(error);

      await replyEphemeral(interaction, "❌ Đã xảy ra lỗi khi thực hiện command.").catch((replyError) => {
        console.error("FAILED TO SEND ERROR RESPONSE");
        console.error(replyError);
      });
    }
  });
}

async function startBot() {
  try {
    console.log("STARTING YUNKI BOT...");
    console.log("LOADING COMMANDS...");

    await loadCommands(path.join(__dirname, "commands"));

    console.log("");
    console.log(`COMMANDS LOADED: ${client.commands.size}`);
    console.log("");

    const token = process.env.DISCORD_TOKEN;

    if (!token) {
      console.error("DISCORD_TOKEN NOT FOUND");
      console.error("Please configure DISCORD_TOKEN in environment variables or .env file.");
      process.exit(1);
    }

    registerClientEvents(client);
    consoleRl = attachConsoleCommandHandler(() => client);
    console.log("LOGIN TO DISCORD...");

    try {
      await client.login(token);
    } catch (loginError) {
      const msg = String(loginError?.message || "").toLowerCase();
      if (msg.includes("disallowed intent")) {
        console.warn("");
        console.warn("⚠️ SERVER MEMBERS INTENT chưa được bật trên Discord Developer Portal.");
        console.warn("⚠️ Tự động khởi động lại không dùng GuildMembers (tính năng /welcome tự động sẽ chờ đến khi bật intent).");
        console.warn("");

        const oldCommands = client.commands;
        try {
          await client.destroy();
        } catch {}

        client = createDiscordClient(false);
        client.commands = oldCommands;
        registerClientEvents(client);
        await client.login(token);
      } else {
        throw loginError;
      }
    }
  } catch (error) {
    console.error("");
    console.error("========================================");
    console.error("       YUNKI BOT STARTUP ERROR");
    console.error("========================================");
    console.error(error);
    console.error("========================================");
    process.exit(1);
  }
}

startBot();
