import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const categoryNameMap = {
  fullstack: "全栈",
  frontend: "前端",
  backend: "后端",
  tool: "工具",
  image: "图片工具",
  text: "文本工具",
  video: "视频工具",
  audio: "音频工具",
  encoding: "编码转换",
  generator: "生成器",
  calculator: "计算器",
  developer: "开发工具",
  other: "其他",
};

export const categoryIconMap = {
  fullstack: "🛠️",
  frontend: "🖥️",
  backend: "🗄️",
  tool: "🧰",
  image: "🖼️",
  text: "🔤",
  video: "🎬",
  audio: "🎵",
  encoding: "🔁",
  generator: "✨",
  calculator: "🧮",
  developer: "💻",
  other: "🧩",
};

const toolCardMetaMap = {
  "audio-converter": { shortTitle: "音频转换工具", icon: "🎵" },
  "bar-chart-generator": { shortTitle: "柱状图生成器", icon: "📊" },
  "base-converter": { shortTitle: "进制转换器", icon: "🔢" },
  "base64-encoder-decoder": { shortTitle: "Base64 编解码", icon: "🧾" },
  "base85-encoder-decoder": { shortTitle: "Base85 编解码", icon: "85" },
  "binary-code-calculator": { shortTitle: "原反补码计算", icon: "0/1" },
  "bullshit-generator": { shortTitle: "文章生成器", icon: "📝" },
  "countdown-timer": { shortTitle: "倒计时器", icon: "⏳" },
  "cron-generator": { shortTitle: "Cron 生成器", icon: "🗓️" },
  "favicon-generator": { shortTitle: "Favicon 生成器", icon: "🌐" },
  "glitch-text-generator": { shortTitle: "故障文字生成", icon: "⚡" },
  "gif-converter": { shortTitle: "动图转换", icon: "🎞️" },
  "handwriting-generator": { shortTitle: "手写文本生成", icon: "✍️" },
  "html-to-markdown": { shortTitle: "HTML 转 Markdown", icon: "🔁" },
  "json-formatter": { shortTitle: "JSON 格式化校验", icon: "{}" },
  "url-encoder-decoder": { shortTitle: "URL 编解码", icon: "URL" },
  "xsd-viewer": { shortTitle: "XSD 结构查看", icon: "XSD" },
  "image-background-remover": { shortTitle: "图片去背景", icon: "🪄" },
  "image-compressor": { shortTitle: "图片压缩", icon: "🗜️" },
  "image-format-converter": { shortTitle: "图片格式转换", icon: "🔄" },
  "image-cropper": { shortTitle: "图片裁剪", icon: "✂️" },
  "image-stitcher": { shortTitle: "拼接长图", icon: "🧩" },
  "image-to-pdf": { shortTitle: "图片转PDF", icon: "📑" },
  "image-watermark": { shortTitle: "图片水印", icon: "©" },
  "ocr": { shortTitle: "文字识别 OCR", icon: "🔎" },
  "password-generator": { shortTitle: "密码生成器", icon: "🔐" },
  "pdf-to-image": { shortTitle: "PDF 转图片", icon: "📄" },
  "periodic-table": { shortTitle: "元素周期表", icon: "⚗️" },
  "pixel-art-converter": { shortTitle: "像素画转换", icon: "🟪" },
  "qrcode-generator": { shortTitle: "二维码生成器", icon: "▦" },
  "rainbow-text-generator": { shortTitle: "彩虹文字生成", icon: "🌈" },
  "scrambled-text-generator": { shortTitle: "乱序文字生成", icon: "🔀" },
  "svg-optimizer": { shortTitle: "SVG 优化工具", icon: "📐" },
  "text-counter": { shortTitle: "文本计数器", icon: "🔤" },
  "text-diff": { shortTitle: "文本对比工具", icon: "🆚" },
  "text-formatter": { shortTitle: "文本格式化工具", icon: "🧹" },
  "timestamp-converter": { shortTitle: "时间戳转换", icon: "🕒" },
  "unit-converter": { shortTitle: "单位换算器", icon: "📏" },
  "video-compressor": { shortTitle: "视频压缩工具", icon: "📦" },
  "video-converter": { shortTitle: "视频格式转换", icon: "🎞️" },
  "video-to-gif": { shortTitle: "视频转 GIF 工具", icon: "🎬" },
  "volume-calculator": { shortTitle: "体积计算器", icon: "🧊" },
  "wing-nickname-generator": { shortTitle: "翅膀昵称生成", icon: "🪽" },
};

function humanizeSlug(slug) {
  return slug
    .replace(/[-_]/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function readMetadata(filePath) {
  const content = fs.readFileSync(filePath, "utf8");
  const frontmatter = content.match(/^---[\s\S]*?---/)?.[0] || "";
  const metadata = {};

  frontmatter.split("\n").slice(1, -1).forEach((line) => {
    if (line.trim().startsWith("import ")) return;
    const [key, ...valueParts] = line.split(":");
    if (!key || valueParts.length === 0) return;
    metadata[key.trim()] = valueParts.join(":").trim().replace(/^["']|["']$/g, "");
  });

  return metadata;
}

const toolsDirectoryCandidates = [
  path.join(process.cwd(), "src", "pages", "tools"),
  fileURLToPath(new URL("../pages/tools", import.meta.url)),
];
const toolsDirectory = toolsDirectoryCandidates.find((directory) => fs.existsSync(directory));
if (!toolsDirectory) {
  throw new Error("无法定位工具页面目录，导航元数据生成失败。");
}

const toolFiles = fs.readdirSync(toolsDirectory)
  .filter((file) => file.endsWith(".astro") || file.endsWith(".md"));

export const toolPages = toolFiles.map((file) => {
  const slug = file.replace(/\.astro$|\.md$/, "");
  const metadata = readMetadata(path.join(toolsDirectory, file));
  if (!metadata.title) return null;

  const title = metadata.title;
  const description = metadata.description || `这是${title}的详细页面`;
  const category = metadata.category || "tool";
  const cardMeta = toolCardMetaMap[slug] || {};
  const technologies = metadata.technologies
    ? metadata.technologies.split(",").map((technology) => technology.trim())
    : [];

  return {
    slug,
    title,
    titulo: title,
    shortTitle: cardMeta.shortTitle || humanizeSlug(slug),
    description,
    descripcion: description,
    url: `/tools/${slug}`,
    type: "工具",
    technologies,
    tecnologias: technologies,
    category,
    categoria: category,
    icon: cardMeta.icon || categoryIconMap[category] || categoryIconMap.tool,
    isToolPage: true,
    order: metadata.order ? Number.parseInt(metadata.order, 10) : undefined,
  };
}).filter(Boolean);

export const toolCategories = [...new Set(toolPages.map((tool) => tool.category))];
export const toolTitleMap = Object.fromEntries(toolPages.map((tool) => [tool.slug, tool.shortTitle]));
