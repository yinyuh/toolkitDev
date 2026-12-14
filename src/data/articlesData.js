export const articles = [
  {
    slug: "base64-vs-base85",
    title: "Base64 与 Base85 有什么区别？编码场景与选择指南",
    description: "从编码密度、字符集、兼容性和实际应用场景出发，判断应该在接口、文件或文本传输中选择哪种编码。",
    category: "编码与数据",
    publishedAt: "2026-12-14",
    readingTime: "6 分钟",
    tags: ["Base64", "Ascii85", "数据传输"],
    relatedTools: [
      { title: "Base64 编解码", url: "/tools/base64-encoder-decoder", description: "文本、图片和文件与 Base64 互转" },
      { title: "Base85 编解码", url: "/tools/base85-encoder-decoder", description: "使用标准 Ascii85 处理文本与二进制文件" },
    ],
  },
  {
    slug: "image-format-guide",
    title: "PNG、JPEG、WebP 与 GIF 怎么选？图片格式实用指南",
    description: "根据照片、图标、透明背景、动画和体积要求选择图片格式，并给出可直接执行的压缩与转换顺序。",
    category: "图片与性能",
    publishedAt: "2026-12-14",
    readingTime: "7 分钟",
    tags: ["PNG", "JPEG", "WebP", "GIF"],
    relatedTools: [
      { title: "图片格式转换", url: "/tools/image-format-converter", description: "在常见图片格式之间转换" },
      { title: "图片压缩", url: "/tools/image-compressor", description: "在浏览器中压缩图片体积" },
    ],
  },
  {
    slug: "browser-local-processing",
    title: "为什么这些工具不需要上传文件？浏览器本地处理原理与边界",
    description: "了解 FileReader、ArrayBuffer、Worker 等浏览器能力如何完成本地文件处理，以及内存、兼容性和安全方面需要注意什么。",
    category: "前端原理",
    publishedAt: "2026-12-14",
    readingTime: "5 分钟",
    tags: ["浏览器", "隐私", "文件处理"],
    relatedTools: [
      { title: "Base85 编解码", url: "/tools/base85-encoder-decoder", description: "观察文本和二进制文件的本地转换过程" },
      { title: "文本对比", url: "/tools/text-diff", description: "直接在浏览器中比较文本差异" },
    ],
  },
].map((article) => ({
  ...article,
  url: `/articles/${article.slug}`,
}));
