import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ComponentType,
  ContainerBuilder,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  MessageFlags,
  SectionBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  TextDisplayBuilder,
  ThumbnailBuilder
} from "discord.js";

export const MAX_TEXT_DISPLAY_TOTAL = 4000;
export const MAX_SELECT_OPTIONS = 25;
export const MAX_ROW_BUTTONS = 5;

const COLOR_PRESETS = {
  white: 0xffffff,
  black: 0x111827,
  blurple: 0x5865f2,
  blue: 0x3b82f6,
  cyan: 0x38bdf8,
  aqua: 0x22d3ee,
  green: 0x57f287,
  red: 0xed4245,
  yellow: 0xfee75c,
  pink: 0xeb459e,
  purple: 0x9b59b6,
  orange: 0xf97316
};

const BUTTON_STYLES = {
  primary: ButtonStyle.Primary,
  secondary: ButtonStyle.Secondary,
  success: ButtonStyle.Success,
  danger: ButtonStyle.Danger
};

/**
 * Chuyển mã màu hex (#RGB, #RRGGBB, 0xRRGGBB) hoặc tên màu sang số nguyên 24-bit.
 * Trả về null nếu bỏ trống; ném Error nếu sai định dạng.
 */
export function parseColorInput(input) {
  if (input === undefined || input === null) return null;
  if (typeof input === "number") {
    if (!Number.isInteger(input) || input < 0 || input > 0xffffff) {
      throw new Error("Mã màu số phải nằm trong khoảng 0x000000 - 0xFFFFFF.");
    }
    return input;
  }

  const raw = String(input).trim().toLowerCase();
  if (!raw) return null;

  if (Object.hasOwn(COLOR_PRESETS, raw)) {
    return COLOR_PRESETS[raw];
  }

  const cleaned = raw.replace(/^#|^0x/, "");
  if (/^[0-9a-f]{3}$/.test(cleaned)) {
    const expanded = cleaned
      .split("")
      .map(ch => ch + ch)
      .join("");
    return Number.parseInt(expanded, 16);
  }

  if (/^[0-9a-f]{6}$/.test(cleaned)) {
    return Number.parseInt(cleaned, 16);
  }

  throw new Error(
    "Mã màu không hợp lệ. Dùng dạng `#FFFFFF`, `#5865F2` hoặc tên màu (`white`, `blue`, `cyan`, `pink`, `green`, `red`)."
  );
}

export function formatHexColor(color) {
  if (typeof color !== "number" || !Number.isFinite(color)) return null;
  return `#${Math.max(0, Math.min(0xffffff, Math.floor(color)))
    .toString(16)
    .padStart(6, "0")
    .toUpperCase()}`;
}

export function isValidHttpUrl(url) {
  if (!url || typeof url !== "string") return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function isValidMediaUrl(url) {
  if (!url || typeof url !== "string") return false;
  const trimmed = url.trim();
  if (trimmed.startsWith("attachment://") && trimmed.length > "attachment://".length) {
    return true;
  }
  return isValidHttpUrl(trimmed);
}

/**
 * Phân tích emoji từ chuỗi Unicode ("🛒") hoặc Discord custom emoji ("<:name:id>", "<a:name:id>").
 */
export function parseEmojiInput(raw) {
  if (!raw || typeof raw !== "string") return undefined;
  const text = raw.trim();
  if (!text) return undefined;

  const customMatch = text.match(/^<(a?):([a-zA-Z0-9_~]{1,64}):(\d{17,20})>$/);
  if (customMatch) {
    return {
      animated: customMatch[1] === "a",
      name: customMatch[2],
      id: customMatch[3]
    };
  }

  const shortMatch = text.match(/^([a-zA-Z0-9_~]{1,64}):(\d{17,20})$/);
  if (shortMatch) {
    return {
      name: shortMatch[1],
      id: shortMatch[2]
    };
  }

  if (/^\d{17,20}$/.test(text)) {
    return { id: text };
  }

  return { name: text };
}

/**
 * Tách nội dung theo dòng "---" để chèn SeparatorBuilder giữa các đoạn văn bản.
 */
function splitContentBlocks(content) {
  if (!content || typeof content !== "string") return [];
  const normalized = content.replace(/\r\n/g, "\n").trim();
  if (!normalized) return [];

  return normalized
    .split(/\n[ \t]*---[ \t]*\n/g)
    .map(part => part.trim())
    .filter(Boolean);
}

function buildMediaGallery(urls, description) {
  const list = Array.isArray(urls) ? urls : [urls];
  const valid = list.map(u => String(u ?? "").trim()).filter(isValidMediaUrl).slice(0, 10);
  if (valid.length === 0) return null;

  const gallery = new MediaGalleryBuilder();
  for (const url of valid) {
    const item = new MediaGalleryItemBuilder().setURL(url);
    if (description) item.setDescription(String(description).slice(0, 1024));
    gallery.addItems(item);
  }
  return gallery;
}

function buildButtonRow(buttons, guildId, panelId) {
  if (!Array.isArray(buttons) || buttons.length === 0) return null;

  const row = new ActionRowBuilder();
  let count = 0;

  for (const btn of buttons.slice(0, MAX_ROW_BUTTONS)) {
    if (!btn?.label) continue;
    const label = String(btn.label).trim().slice(0, 80);
    if (!label) continue;

    const builder = new ButtonBuilder().setLabel(label);
    const emoji = parseEmojiInput(btn.emoji);
    if (emoji) builder.setEmoji(emoji);

    if (btn.type === "link" || btn.url) {
      if (!isValidHttpUrl(btn.url)) {
        throw new Error(`Link button "${label}" có URL không hợp lệ (cần http:// hoặc https://).`);
      }
      builder.setStyle(ButtonStyle.Link).setURL(btn.url.trim());
    } else {
      const btnId = String(btn.id || `btn_${count + 1}`).slice(0, 32);
      const styleKey = String(btn.style || "secondary").toLowerCase();
      const style = BUTTON_STYLES[styleKey] ?? ButtonStyle.Secondary;
      builder
        .setStyle(style)
        .setCustomId(
          btn.type === "ticket"
            ? `yunki:panel:ticket:${guildId || "0"}:${btnId}`
            : `yunki:panel:btn:${guildId || "0"}:${panelId || "quick"}:${btnId}`
        );
    }

    row.addComponents(builder);
    count++;
  }

  return count > 0 ? row : null;
}

function buildSelectRow(select, guildId, panelId) {
  if (!select || !Array.isArray(select.options) || select.options.length === 0) {
    return null;
  }

  const menu = new StringSelectMenuBuilder()
    .setCustomId(`yunki:panel:select:${guildId || "0"}:${panelId || "quick"}`)
    .setPlaceholder(String(select.placeholder || "Chọn một mục...").slice(0, 150))
    .setMinValues(1)
    .setMaxValues(1);

  for (const opt of select.options.slice(0, MAX_SELECT_OPTIONS)) {
    if (!opt?.label || !opt?.value) continue;

    const optionBuilder = new StringSelectMenuOptionBuilder()
      .setLabel(String(opt.label).trim().slice(0, 100))
      .setValue(String(opt.value).trim().slice(0, 100));

    if (opt.description) {
      optionBuilder.setDescription(String(opt.description).trim().slice(0, 100));
    }

    const emoji = parseEmojiInput(opt.emoji);
    if (emoji) {
      optionBuilder.setEmoji(emoji);
    }

    menu.addOptions(optionBuilder);
  }

  if (menu.options.length === 0) return null;
  return new ActionRowBuilder().addComponents(menu);
}

/**
 * Tạo payload Discord Components V2 Container giống các mẫu trong ảnh.
 */
export function buildContainerPayload(spec, options = {}) {
  const {
    guildId = "0",
    panelId = "quick",
    ephemeral = false,
    isEdit = false,
    allowPing = false
  } = options;

  const container = new ContainerBuilder();

  const color = parseColorInput(spec.color);
  if (color !== null) {
    container.setAccentColor(color);
  }

  if (spec.spoiler === true) {
    container.setSpoiler(true);
  }

  const title = typeof spec.title === "string" ? spec.title.trim() : "";
  const contentBlocks = splitContentBlocks(spec.content);
  const footer = typeof spec.footer === "string" ? spec.footer.trim() : "";
  const imagePosition = ["top", "middle", "bottom"].includes(spec.imagePosition)
    ? spec.imagePosition
    : "middle";

  const imageList = Array.isArray(spec.images) && spec.images.length > 0
    ? spec.images
    : spec.image
      ? [spec.image]
      : [];

  for (const img of imageList) {
    if (img && !isValidMediaUrl(img)) {
      throw new Error("URL ảnh phải bắt đầu bằng `https://`, `http://` hoặc `attachment://`.");
    }
  }

  if (spec.thumbnail && !isValidMediaUrl(spec.thumbnail)) {
    throw new Error("URL thumbnail phải bắt đầu bằng `https://`, `http://` hoặc `attachment://`.");
  }

  const totalTextLength =
    title.length +
    contentBlocks.reduce((sum, block) => sum + block.length, 0) +
    footer.length;

  if (totalTextLength === 0 && imageList.length === 0) {
    throw new Error("Tin nhắn phải có ít nhất tiêu đề, nội dung hoặc hình ảnh.");
  }

  if (totalTextLength > MAX_TEXT_DISPLAY_TOTAL) {
    throw new Error(
      `Tổng độ dài văn bản (${totalTextLength} ký tự) vượt quá giới hạn ${MAX_TEXT_DISPLAY_TOTAL} ký tự của Discord Components V2.`
    );
  }

  const gallery = buildMediaGallery(imageList, spec.imageAlt);

  // Ảnh ở trên cùng (giống ảnh 3: ƯU ĐÃI MUA HÀNG LẦN ĐẦU)
  if (gallery && imagePosition === "top") {
    container.addMediaGalleryComponents(gallery);
  }

  // Tiêu đề (hỗ trợ Thumbnail bên phải nếu truyền thumbnail)
  if (title) {
    if (spec.thumbnail) {
      const section = new SectionBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(title))
        .setThumbnailAccessory(new ThumbnailBuilder().setURL(spec.thumbnail.trim()));
      container.addSectionComponents(section);
    } else {
      container.addTextDisplayComponents(new TextDisplayBuilder().setContent(title));
    }
  }

  const hasBodyAfterTitle =
    contentBlocks.length > 0 ||
    (gallery && imagePosition === "middle") ||
    footer.length > 0;

  if (title && spec.divider !== false && hasBodyAfterTitle) {
    container.addSeparatorComponents(
      new SeparatorBuilder()
        .setDivider(true)
        .setSpacing(SeparatorSpacingSize.Small)
    );
  }

  // Nội dung chính (hỗ trợ tách đoạn bằng ---)
  contentBlocks.forEach((block, index) => {
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(block));
    if (index < contentBlocks.length - 1) {
      container.addSeparatorComponents(
        new SeparatorBuilder()
          .setDivider(true)
          .setSpacing(SeparatorSpacingSize.Small)
      );
    }
  });

  // Ảnh ở giữa (giống ảnh 1: Bảng giá)
  if (gallery && imagePosition === "middle") {
    container.addMediaGalleryComponents(gallery);
  }

  // Chân trang / dòng link
  if (footer) {
    if (spec.footerDivider) {
      container.addSeparatorComponents(
        new SeparatorBuilder()
          .setDivider(true)
          .setSpacing(SeparatorSpacingSize.Small)
      );
    }
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(footer));
  }

  // Các nút bấm (Link Button hoặc Info Button)
  const buttonRow = buildButtonRow(spec.buttons, guildId, panelId);
  if (buttonRow) {
    container.addActionRowComponents(buttonRow);
  }

  // Dropdown menu (giống ảnh 1: "Chọn gì chọn nhanh đi ><")
  const selectRow = buildSelectRow(spec.select, guildId, panelId);
  if (selectRow) {
    container.addActionRowComponents(selectRow);
  }

  // Ảnh ở cuối (giống ảnh 2: Tuyển nhân viên)
  if (gallery && imagePosition === "bottom") {
    container.addMediaGalleryComponents(gallery);
  }

  const flags = ephemeral
    ? MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
    : MessageFlags.IsComponentsV2;

  const payload = {
    components: [container],
    flags
  };

  if (allowPing && !ephemeral && !isEdit) {
    payload.allowedMentions = { parse: ["users", "roles", "everyone"] };
  }

  if (isEdit) {
    payload.content = null;
    payload.embeds = [];
  }

  return payload;
}

const V2_COMPONENT_TYPES = new Set([
  ComponentType.Section,
  ComponentType.TextDisplay,
  ComponentType.Thumbnail,
  ComponentType.MediaGallery,
  ComponentType.File,
  ComponentType.Separator,
  ComponentType.Container
]);

function containsV2Components(components) {
  if (!Array.isArray(components)) return false;
  return components.some(c => c && V2_COMPONENT_TYPES.has(c.type));
}

/**
 * Chuẩn hóa JSON thô (Components V2 hoặc Embed truyền thống) thành payload gửi Discord.
 */
export function buildRawJsonPayload(raw, options = {}) {
  const { ephemeral = false, isEdit = false, allowPing = false } = options;

  let data = raw;
  if (typeof raw === "string") {
    data = JSON.parse(raw);
  }

  if (!data || typeof data !== "object") {
    throw new Error("JSON phải là object hoặc mảng components.");
  }

  // Cho phép dán trực tiếp 1 Container object { type: 17, components: [...] }
  if (!Array.isArray(data) && data.type === ComponentType.Container) {
    data = { components: [data] };
  } else if (Array.isArray(data)) {
    data = { components: data };
  }

  const components = Array.isArray(data.components) ? data.components : undefined;
  const usesV2 =
    Boolean((data.flags ?? 0) & MessageFlags.IsComponentsV2) ||
    containsV2Components(components);

  if (usesV2) {
    if (data.content || (Array.isArray(data.embeds) && data.embeds.length > 0)) {
      throw new Error(
        "Tin nhắn Components V2 không được dùng kèm `content` hoặc `embeds` ở cấp ngoài (hãy đưa chữ vào `TextDisplay`)."
      );
    }
    if (!components || components.length === 0) {
      throw new Error("Tin nhắn Components V2 phải có mảng `components` không rỗng.");
    }

    let flags = Number(data.flags || 0) | MessageFlags.IsComponentsV2;
    if (ephemeral) flags |= MessageFlags.Ephemeral;

    const payload = { components, flags };
    if (allowPing && !ephemeral && !isEdit) {
      payload.allowedMentions = { parse: ["users", "roles", "everyone"] };
    }
    if (isEdit) {
      payload.content = null;
      payload.embeds = [];
    }
    return payload;
  }

  // Fallback cho tin nhắn Embed/Content truyền thống
  const content = typeof data.content === "string" ? data.content : undefined;
  const embeds = Array.isArray(data.embeds) ? data.embeds : undefined;

  if (!content && (!embeds || embeds.length === 0) && (!components || components.length === 0)) {
    throw new Error("JSON cần có ít nhất `content`, `embeds` hoặc `components`.");
  }

  const payload = {};
  if (content !== undefined) payload.content = content;
  if (embeds !== undefined) payload.embeds = embeds;
  if (components !== undefined) payload.components = components;
  if (ephemeral) payload.flags = MessageFlags.Ephemeral;
  if (allowPing && !ephemeral && !isEdit) {
    payload.allowedMentions = { parse: ["users", "roles", "everyone"] };
  }

  return payload;
}

/**
 * Trích xuất lại tiêu đề / nội dung / footer / ảnh / màu từ tin nhắn Components V2 đã gửi.
 */
export function extractSpecFromMessage(message) {
  const container = message?.components?.find(
    c => c.type === ComponentType.Container
  );
  if (!container) return null;

  const children = Array.isArray(container.components) ? container.components : [];
  const textParts = [];
  let image = null;
  let imagePosition = "middle";
  let thumbnail = null;
  let firstGalleryIndex = -1;
  let firstTextIndex = -1;
  let lastTextIndex = -1;
  let divider = false;

  children.forEach((child, idx) => {
    if (child.type === ComponentType.TextDisplay) {
      if (firstTextIndex === -1) firstTextIndex = idx;
      lastTextIndex = idx;
      textParts.push(child.content || "");
    } else if (child.type === ComponentType.Section) {
      if (firstTextIndex === -1) firstTextIndex = idx;
      lastTextIndex = idx;
      const sectionText = (child.components || [])
        .filter(c => c.type === ComponentType.TextDisplay)
        .map(c => c.content || "")
        .join("\n");
      if (sectionText) textParts.push(sectionText);
      if (child.accessory?.type === ComponentType.Thumbnail) {
        thumbnail = child.accessory.media?.url || child.accessory.url || null;
      }
    } else if (child.type === ComponentType.MediaGallery) {
      if (firstGalleryIndex === -1) firstGalleryIndex = idx;
      const firstItem = child.items?.[0];
      image = firstItem?.media?.url || firstItem?.url || image;
    } else if (child.type === ComponentType.Separator && idx <= 2) {
      divider = true;
    }
  });

  if (firstGalleryIndex !== -1) {
    if (firstTextIndex === -1 || firstGalleryIndex < firstTextIndex) {
      imagePosition = "top";
    } else if (firstGalleryIndex > lastTextIndex) {
      imagePosition = "bottom";
    } else {
      imagePosition = "middle";
    }
  }

  let title = "";
  let content = "";
  let footer = "";

  if (textParts.length === 1) {
    content = textParts[0];
  } else if (textParts.length === 2) {
    title = textParts[0];
    content = textParts[1];
  } else if (textParts.length >= 3) {
    title = textParts[0];
    footer = textParts[textParts.length - 1];
    content = textParts.slice(1, -1).join("\n---\n");
  }

  return {
    color: formatHexColor(container.accentColor ?? container.accent_color),
    title,
    content,
    footer,
    image,
    imagePosition,
    thumbnail,
    divider
  };
}
