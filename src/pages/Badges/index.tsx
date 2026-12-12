import { useId, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useStore } from '@/store';
import { BADGES, evaluate, type BadgeState } from '@/lib/achievements';
import BadgeIcon from '@/features/badges/BadgeIcon';
import BadgeUnlock from '@/features/badges/BadgeUnlock';
import {
  WarriorBanana,
  BananaClimbLogo,
  PageHeader,
  SectionHeader,
  Card,
  Sheet,
  Button,
  haptic,
  useToast,
} from '@/ui';
import styles from './Badges.module.css';

const TIER_LABEL: Record<string, string> = {
  common: '常规',
  rare: '进阶',
  epic: '稀有',
};

const TILT_CLASSES = [
  styles.tiltA,
  styles.tiltB,
  styles.tiltC,
  styles.tiltD,
];

function badgeNumber(id: string): string {
  const idx = BADGES.findIndex((b) => b.id === id);
  return String((idx >= 0 ? idx : 0) + 1).padStart(2, '0');
}

function dataUrlToBlob(dataUrl: string): Blob {
  const [head, body] = dataUrl.split(',');
  const mime = /:(.*?);/.exec(head)?.[1] ?? 'image/png';
  const bin = atob(body);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

function triggerPngDownload(dataUrl: string, filename: string): boolean {
  try {
    const blob = dataUrlToBlob(dataUrl);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    return true;
  } catch {
    return false;
  }
}

/** 紧凑精致的圆形收集进度环 */
function ProgressRing({ unlocked, total }: { unlocked: number; total: number }) {
  const uid = useId().replace(/:/g, '');
  const ratio = total === 0 ? 0 : Math.min(1, unlocked / total);
  const pct = Math.round(ratio * 100);
  const size = 64;
  const r = 25;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - ratio);

  return (
    <div className={styles.ringWrap} aria-label={`收集进度 ${pct}%`}>
      <svg viewBox={`0 0 ${size} ${size}`} className={styles.ringSvg} aria-hidden="true">
        <defs>
          <linearGradient id={`ring-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#1B1917" />
            <stop offset="100%" stopColor="#FF621F" />
          </linearGradient>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="rgba(27, 25, 23, 0.14)"
          strokeWidth={6}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={`url(#ring-${uid})`}
          strokeWidth={6}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          className={styles.ringArc}
        />
      </svg>
      <span className={styles.ringPct}>{pct}%</span>
    </div>
  );
}

function StickerTile({
  state,
  index,
  onClick,
}: {
  state: BadgeState;
  index: number;
  onClick: () => void;
}) {
  const { def, unlocked, progress, unlockedOn } = state;
  const ratio = Math.max(0, Math.min(1, progress / def.target));
  const num = badgeNumber(def.id);
  const tiltClass = unlocked ? TILT_CLASSES[index % TILT_CLASSES.length] : '';

  return (
    <button
      type="button"
      className={`${styles.sticker} ${
        unlocked ? `${styles.stickerUnlocked} ${styles[`stickerBg_${def.tier}`]} ${tiltClass}` : styles.stickerLocked
      }`}
      onClick={() => {
        haptic('light');
        onClick();
      }}
    >
      <span className={styles.stickerMetaRow}>
        <span className={styles.stickerNo}>#{num}</span>
        <span className={`${styles.rarityTag} ${styles[`rarity_${def.tier}`]}`}>
          {TIER_LABEL[def.tier] ?? '常规'}
        </span>
      </span>

      <span
        className={`${styles.medal} ${
          unlocked ? styles[`medal_${def.tier}`] : styles.medalLocked
        }`}
        aria-hidden="true"
      >
        <span className={styles.medalSpecular} />
        <span className={styles.medalIcon}>
          <BadgeIcon icon={def.icon} size={34} />
        </span>
      </span>

      <span className={styles.stickerName}>{def.name}</span>

      {unlocked ? (
        <span className={styles.stickerDate}>{unlockedOn ?? '已收集'}</span>
      ) : (
        <span className={styles.stickerProgressWrap}>
          <span className={styles.stickerBar} aria-hidden="true">
            <i style={{ width: `${ratio * 100}%` }} />
          </span>
          <span className={styles.stickerProgress}>
            {Math.min(progress, def.target)} / {def.target}
          </span>
        </span>
      )}
    </button>
  );
}

export default function BadgesPage() {
  const navigate = useNavigate();
  const sessions = useStore((s) => s.sessions);
  const states = useMemo(() => evaluate(sessions), [sessions]);
  const unlocked = states.filter((s) => s.unlocked);
  const locked = states.filter((s) => !s.unlocked);
  const [selected, setSelected] = useState<BadgeState | null>(null);
  const [preview, setPreview] = useState<BadgeState | null>(null);
  const [exporting, setExporting] = useState(false);
  const stickerCardRef = useRef<HTMLDivElement>(null);
  const toast = useToast();

  const totalCount = states.length;
  const unlockedCount = unlocked.length;

  const handleSaveSticker = async () => {
    if (!selected || !selected.unlocked || exporting) return;
    const node = stickerCardRef.current;
    if (!node) return;

    haptic('medium');
    setExporting(true);
    try {
      if (document.fonts?.ready) {
        await document.fonts.ready;
      }
      // 动态引入 html-to-image，保持独立懒加载 chunk 不进入主包
      const { toPng } = await import('html-to-image');
      const opts = {
        pixelRatio: 2,
        cacheBust: true,
        backgroundColor: '#FAF7F0',
        style: { transform: 'none' },
      };
      // 预热渲染一次，避免首次截图字体未落盘
      await toPng(node, opts);
      const dataUrl = await toPng(node, opts);

      const filename = `banana-climb-sticker-${selected.def.id}.png`;
      const nav = navigator as Navigator & { canShare?: (data: ShareData) => boolean };
      let shared = false;
      if (typeof nav.share === 'function' && typeof nav.canShare === 'function') {
        try {
          const file = new File([dataUrlToBlob(dataUrl)], filename, { type: 'image/png' });
          if (nav.canShare({ files: [file] })) {
            await nav.share({
              files: [file],
              title: `运动成就徽章 · ${selected.def.name}`,
              text: `我在 MiGo 香蕉派 解锁了「${selected.def.name}」成就贴纸！`,
            });
            shared = true;
            toast('贴纸已分享给好友！', { tone: 'send' });
          }
        } catch (err) {
          if ((err as DOMException)?.name === 'AbortError') {
            return;
          }
          // 非取消错误退回 PNG 下载
        }
      }

      if (!shared) {
        const ok = triggerPngDownload(dataUrl, filename);
        if (ok) {
          toast('贴纸 PNG 已保存，快发给岩友吧！', { tone: 'send' });
        } else {
          toast('下载未能启动，请直接截图保存这张贴纸', { tone: 'orange' });
        }
      }
    } catch {
      toast('生成贴纸失败，请稍后重试或直接截图保存', { tone: 'orange' });
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className={styles.page}>
      <button
        type="button"
        className={styles.backPill}
        onClick={() => {
          haptic('light');
          if (window.history.length > 1) navigate(-1);
          else navigate('/me');
        }}
      >
        ‹ 返回
      </button>

      <PageHeader
        kicker="MIGO · BADGES"
        title="运动成就馆"
        subtitle="把每一次突破高光，收进你的专属运动成就徽章册。"
      />

      {/* 成就英雄横幅卡 */}
      <Card variant="banana" pad="lg" className={styles.hero} aria-label="运动成就徽章收集进度">
        <div className={styles.heroGlow} aria-hidden="true" />
        <div className={styles.heroRow}>
          <div className={styles.warriorStage} aria-hidden="true">
            <WarriorBanana size={102} floating />
          </div>

          <div className={styles.heroBody}>
            <div className={styles.heroTopRow}>
              <div className={styles.heroCountWrap}>
                <span className={styles.heroKicker}>BADGE VAULT</span>
                <h2 className={styles.heroCount}>
                  <span>{unlockedCount} / {totalCount}</span>
                  <small>枚徽章</small>
                </h2>
              </div>
              <ProgressRing unlocked={unlockedCount} total={totalCount} />
            </div>

            <p className={styles.heroSub}>
              {unlockedCount === 0
                ? '完成第一条线路，解锁你的第一枚运动成就徽章'
                : locked.length > 0
                  ? `已收入 ${unlockedCount} 枚徽章，还有 ${locked.length} 枚等你解锁。`
                  : '全套运动成就徽章已集齐，持续刷新个人上限'}
            </p>

            {unlockedCount === 0 && (
              <Link to="/log" className={styles.heroLink} onClick={() => haptic('light')}>
                去爬第一条 →
              </Link>
            )}
          </div>
        </div>
      </Card>

      {/* 已解锁徽章墙 */}
      <section className={styles.section} aria-labelledby="unlocked-title">
        <SectionHeader
          title={<span id="unlocked-title">已收集徽章</span>}
          meta={`${unlockedCount} 枚 · 点开可保存分享`}
        />
        {unlocked.length > 0 ? (
          <div className={styles.grid}>
            {unlocked.map((s, idx) => (
              <StickerTile
                key={s.def.id}
                state={s}
                index={idx}
                onClick={() => setSelected(s)}
              />
            ))}
          </div>
        ) : (
          <Card variant="raised" pad="md" className={styles.placeholderCard}>
            <p className={styles.placeholder}>徽章册还空着，完成第一条线路就会点亮这里。</p>
          </Card>
        )}
      </section>

      {/* 未解锁徽章墙 */}
      <section className={styles.section} aria-labelledby="locked-title">
        <SectionHeader
          title={<span id="locked-title">待解锁徽章</span>}
          meta={`${locked.length} 枚`}
        />
        {locked.length > 0 ? (
          <div className={styles.grid}>
            {locked.map((s, idx) => (
              <StickerTile
                key={s.def.id}
                state={s}
                index={idx}
                onClick={() => setSelected(s)}
              />
            ))}
          </div>
        ) : (
          <Card variant="raised" pad="md" className={styles.placeholderCard}>
            <p className={styles.placeholder}>全部贴纸已集齐，快挑一张分享给岩友！</p>
          </Card>
        )}
      </section>

      <p className={styles.footnote}>贴纸成就由本机攀岩数据实时计算 · 换设备请先导出备份</p>

      {/* 「香蕉成就贴纸」详情 Sheet（保留 Esc / 滚动锁 / 焦点归还） */}
      <Sheet
        open={selected !== null}
        onClose={() => {
          if (!exporting) setSelected(null);
        }}
        surface="paper"
        className={styles.appleSheet}
        title="运动成就徽章"
        subtitle={selected ? `NO.${badgeNumber(selected.def.id)} / ${String(totalCount).padStart(2, '0')} · ${selected.def.en}` : undefined}
      >
        {selected && (
          <div className={styles.detail}>
            {selected.unlocked ? (
              <>
                {/* 可保存独立分享贴纸卡（无 color-mix，确保 html-to-image 100% 精准渲染） */}
                <div className={styles.exportFrame} ref={stickerCardRef}>
                  <div className={`${styles.shareSticker} ${styles[`shareSticker_${selected.def.tier}`]}`}>
                    <div className={styles.shareStickerHeader}>
                      <BananaClimbLogo size="sm" />
                      <span className={`${styles.shareRarity} ${styles[`shareRarity_${selected.def.tier}`]}`}>
                        {TIER_LABEL[selected.def.tier] ?? '常规'}
                      </span>
                    </div>

                    <div className={styles.shareMedalStage}>
                      <span
                        className={`${styles.shareHalo} ${styles[`halo_${selected.def.tier}`]}`}
                        aria-hidden="true"
                      />
                      <span className={`${styles.sheetMedal} ${styles[`medal_${selected.def.tier}`]}`}>
                        <span className={styles.medalSpecular} aria-hidden="true" />
                        <span className={styles.sheetMedalIcon}>
                          <BadgeIcon icon={selected.def.icon} size={54} />
                        </span>
                      </span>
                    </div>

                    <div className={styles.shareCopy}>
                      <span className={styles.shareEn}>{selected.def.en}</span>
                      <h3 className={styles.shareName}>{selected.def.name}</h3>
                      <p className={styles.shareDesc}>{selected.def.desc}</p>
                    </div>

                    <div className={styles.shareFoot}>
                      <span className={styles.shareNo}>
                        NO.{badgeNumber(selected.def.id)} / {String(totalCount).padStart(2, '0')}
                      </span>
                      <span className={styles.shareDate}>
                        {selected.unlockedOn ? `${selected.unlockedOn} 解锁` : '已解锁'}
                      </span>
                    </div>
                  </div>
                </div>

                <Button
                  variant="primary"
                  size="lg"
                  full
                  disabled={exporting}
                  onClick={() => void handleSaveSticker()}
                >
                  {exporting ? '正在生成高清贴纸…' : '保存分享贴纸'}
                </Button>
              </>
            ) : (
              <>
                <div className={styles.lockedPreview}>
                  <span className={`${styles.sheetMedal} ${styles.medalLocked}`}>
                    <span className={styles.medalSpecular} aria-hidden="true" />
                    <span className={styles.sheetMedalIcon}>
                      <BadgeIcon icon={selected.def.icon} size={50} />
                    </span>
                  </span>
                  <span className={`${styles.rarityTag} ${styles[`rarity_${selected.def.tier}`]}`}>
                    {TIER_LABEL[selected.def.tier] ?? '常规'}
                  </span>
                  <h3 className={styles.lockedTitle}>{selected.def.name}</h3>
                  <p className={styles.sheetDesc}>{selected.def.desc}</p>
                </div>

                <div className={styles.sheetProgressCard}>
                  <div className={styles.sheetProgressTop}>
                    <span>解锁进度</span>
                    <strong>
                      {Math.min(selected.progress, selected.def.target)} / {selected.def.target}
                    </strong>
                  </div>
                  <div className={styles.sheetBar} aria-hidden="true">
                    <i
                      style={{
                        width: `${Math.min(1, selected.progress / selected.def.target) * 100}%`,
                      }}
                    />
                  </div>
                </div>
              </>
            )}

            {import.meta.env.DEV && (
              <div className={styles.previewWrap}>
                <Button variant="secondary" size="md" onClick={() => setPreview(selected)}>
                  预览解锁动效
                </Button>
              </div>
            )}
          </div>
        )}
      </Sheet>

      {preview && <BadgeUnlock state={preview} onClose={() => setPreview(null)} />}
    </div>
  );
}
