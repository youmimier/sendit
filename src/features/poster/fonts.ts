// 导出 PNG 前的字体准备。
// 字体全部本地(public/fonts,unicode-range 分片):必须按"实际用到的文字"逐片加载,
// 否则 html-to-image 抓到的 foreignObject 里中文会掉字。

const FONT_FACES: { family: string; weight: string }[] = [
  { family: 'Anton', weight: '400' },
  { family: 'Bebas Neue', weight: '400' },
  { family: 'ZCOOL QingKe HuangYou', weight: '400' },
  { family: 'Permanent Marker', weight: '400' },
  { family: 'Space Mono', weight: '400' },
  { family: 'Space Mono', weight: '700' },
  { family: 'Noto Sans SC', weight: '400' },
  { family: 'Noto Sans SC', weight: '700' },
];

/**
 * 等待海报用到的字体全部就绪。
 * @param sampleText 海报里会出现的文字(通常是 node.textContent),让分片字体命中正确的 unicode-range。
 */
export async function loadPosterFonts(sampleText = ''): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return;
  const sample = sampleText || 'SEND IT. 岩记 你的月度战绩0123456789%';
  await Promise.all(
    FONT_FACES.map(({ family, weight }) =>
      document.fonts.load(`${weight} 40px "${family}"`, sample).catch(() => undefined),
    ),
  );
  try {
    await document.fonts.ready;
  } catch {
    /* 老浏览器没有 ready,忽略 */
  }
}
