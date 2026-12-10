import { useId, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '@/store';
import { evaluate, type BadgeState } from '@/lib/achievements';
import BadgeIcon from '@/features/badges/BadgeIcon';
import BadgeUnlock from '@/features/badges/BadgeUnlock';
import PageHeader from '@/ui/PageHeader';
import SectionHeader from '@/ui/SectionHeader';
import Card from '@/ui/Card';
import Sheet from '@/ui/Sheet';
import Button from '@/ui/Button';
import { BigBananaSpark } from '@/ui/BananaArt';
import { haptic } from '@/ui/haptic';
import styles from './Badges.module.css';

const TIER_CN: Record<string, string> = {
  common: '香蕉金 · 常规',
  rare: '森林绿 · 稀有',
  epic: '蜜橘橙 · 史诗',
};

/** 顶部英雄卡的弧形香蕉金进度仪表（240° 开口圆弧） */
function ArcGauge({ unlocked, total }: { unlocked: number; total: number }) {
  const uid = useId().replace(/:/g, '');
  const ratio = total === 0 ? 0 : Math.max(0, Math.min(1, unlocked / total));
  const r = 56;
  const cx = 74;
  const cy = 70;
  // 240° 弧长：从 150° 顺时针扫到 390° (30°)
  const startDeg = 150;
  const sweepDeg = 240;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const pt = (deg: number) => ({
    x: cx + r * Math.cos(toRad(deg)),
    y: cy + r * Math.sin(toRad(deg)),
  });
  const start = pt(startDeg);
  const end = pt(startDeg + sweepDeg);
  const arcPath = `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 1 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
  const arcLen = (sweepDeg / 360) * 2 * Math.PI * r;
  const dashOffset = arcLen * (1 - ratio);

  return (
    <div className={styles.arcWrap} aria-hidden="true">
      <svg viewBox="0 0 148 122" className={styles.arcSvg}>
        <defs>
          <linearGradient id={`arc-${uid}`} x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#FFE45C" />
            <stop offset="55%" stopColor="#FFD200" />
            <stop offset="100%" stopColor="#FF7A1A" />
          </linearGradient>
        </defs>
        <path
          d={arcPath}
          fill="none"
          stroke="var(--surface-2)"
          strokeWidth={11}
          strokeLinecap="round"
        />
        <path
          d={arcPath}
          fill="none"
          stroke={`url(#arc-${uid})`}
          strokeWidth={11}
          strokeLinecap="round"
          strokeDasharray={arcLen}
          strokeDashoffset={dashOffset}
          className={styles.arcProgress}
        />
      </svg>
      <div className={styles.arcCenter}>
        <span className={styles.arcNum}>{unlocked}</span>
        <span className={styles.arcTotal}>/ {total}</span>
      </div>
    </div>
  );
}

function BadgeCard({ state, onClick }: { state: BadgeState; onClick: () => void }) {
  const { def, unlocked, progress, unlockedOn } = state;
  const ratio = Math.max(0, Math.min(1, progress / def.target));

  return (
    <button
      type="button"
      className={`${styles.card} ${unlocked ? styles.unlockedCard : styles.lockedCard}`}
      onClick={() => {
        haptic('light');
        onClick();
      }}
    >
      <span
        className={`${styles.medal} ${
          unlocked ? styles[`medal_${def.tier}`] : styles.medalLocked
        }`}
        aria-hidden="true"
      >
        <span className={styles.medalSpecular} />
        <span className={styles.medalIcon}>
          <BadgeIcon icon={def.icon} size={32} />
        </span>
      </span>

      <span className={styles.cardName}>{def.name}</span>

      {unlocked ? (
        <span className={styles.cardDate}>{unlockedOn ?? '已获得'}</span>
      ) : (
        <span className={styles.cardProgressWrap}>
          <span className={styles.cardBar} aria-hidden="true">
            <i style={{ width: `${ratio * 100}%` }} />
          </span>
          <span className={styles.cardProgress}>
            {Math.min(progress, def.target)}/{def.target}
          </span>
        </span>
      )}
    </button>
  );
}

export default function BadgesPage() {
  const sessions = useStore((s) => s.sessions);
  const states = useMemo(() => evaluate(sessions), [sessions]);
  const unlocked = states.filter((s) => s.unlocked);
  const locked = states.filter((s) => !s.unlocked);
  const [selected, setSelected] = useState<BadgeState | null>(null);
  const [preview, setPreview] = useState<BadgeState | null>(null);

  const pct = states.length === 0 ? 0 : Math.round((unlocked.length / states.length) * 100);

  return (
    <div className={styles.page}>
      <PageHeader
        kicker="SEND IT. / AWARDS"
        title="徽章"
        subtitle="每一枚奖章，都是在岩壁上留下的闪光证据。"
      />

      {/* 顶部进度英雄卡：弧形香蕉金进度条 + 解锁数 */}
      <Card variant="raised" pad="lg" className={styles.hero} aria-label="徽章解锁进度">
        <div className={styles.heroGlow} aria-hidden="true" />
        <div className={styles.heroRow}>
          <ArcGauge unlocked={unlocked.length} total={states.length} />
          <div className={styles.heroInfo}>
            <span className={styles.heroTag}>
              <BigBananaSpark size={13} />
              <span>已收集 {pct}%</span>
            </span>
            <h2 className={styles.heroHeading}>
              {unlocked.length === 0
                ? '等待第一枚奖章'
                : unlocked.length === states.length
                  ? '全成就大满贯'
                  : `已点亮 ${unlocked.length} 枚奖章`}
            </h2>
            <p className={styles.heroSub}>
              {unlocked.length === 0
                ? '完成第一条完攀，第一枚大香蕉奖章就会亮起来。'
                : locked.length > 0
                  ? `还有 ${locked.length} 枚奖章在墙上等你摘下。`
                  : '你已经把目前所有岩壁成就全部收入囊中。'}
            </p>
            {unlocked.length === 0 && (
              <Link to="/log" className={styles.heroLink} onClick={() => haptic('light')}>
                去爬第一条 →
              </Link>
            )}
          </div>
        </div>
      </Card>

      <section className={styles.section} aria-labelledby="unlocked-title">
        <SectionHeader
          title={<span id="unlocked-title">已解锁</span>}
          meta={`${unlocked.length} 枚`}
        />
        {unlocked.length > 0 ? (
          <div className={styles.grid}>
            {unlocked.map((s) => (
              <BadgeCard key={s.def.id} state={s} onClick={() => setSelected(s)} />
            ))}
          </div>
        ) : (
          <Card variant="raised" pad="md" className={styles.placeholderCard}>
            <p className={styles.placeholder}>奖章架还空着，完攀第一条线路就会点亮这里。</p>
          </Card>
        )}
      </section>

      <section className={styles.section} aria-labelledby="locked-title">
        <SectionHeader
          title={<span id="locked-title">进行中</span>}
          meta={`${locked.length} 枚`}
        />
        {locked.length > 0 ? (
          <div className={styles.grid}>
            {locked.map((s) => (
              <BadgeCard key={s.def.id} state={s} onClick={() => setSelected(s)} />
            ))}
          </div>
        ) : (
          <Card variant="raised" pad="md" className={styles.placeholderCard}>
            <p className={styles.placeholder}>全部拿完了，你是真的岩馆常驻。</p>
          </Card>
        )}
      </section>

      <p className={styles.footnote}>徽章由本机数据实时计算 · 换设备请先导出备份</p>

      {/* 明亮苹果风奖章详情 Sheet（保留 Esc / 滚动锁 / 焦点归还） */}
      <Sheet
        open={selected !== null}
        onClose={() => setSelected(null)}
        surface="paper"
        className={styles.appleSheet}
        title={selected?.def.name}
        subtitle={selected?.def.en}
      >
        {selected && (
          <div className={styles.detail}>
            <div className={styles.stageWrap}>
              {selected.unlocked && (
                <span
                  className={`${styles.stageHalo} ${styles[`halo_${selected.def.tier}`]}`}
                  aria-hidden="true"
                />
              )}
              <span
                className={`${styles.sheetMedal} ${
                  selected.unlocked
                    ? styles[`medal_${selected.def.tier}`]
                    : styles.medalLocked
                }`}
              >
                <span className={styles.medalSpecular} aria-hidden="true" />
                <span className={styles.sheetMedalIcon}>
                  <BadgeIcon icon={selected.def.icon} size={52} />
                </span>
              </span>
            </div>

            <span className={`${styles.tierPill} ${styles[`tierPill_${selected.def.tier}`]}`}>
              <i className={`${styles.tierDot} ${styles[`tier_${selected.def.tier}`]}`} aria-hidden="true" />
              {TIER_CN[selected.def.tier] ?? '香蕉金'}
            </span>

            <p className={styles.sheetDesc}>{selected.def.desc}</p>

            <div className={styles.sheetProgressCard}>
              <div className={styles.sheetProgressTop}>
                <span>{selected.unlocked ? '解锁状态' : '达成进度'}</span>
                <strong>
                  {selected.unlocked
                    ? selected.unlockedOn
                      ? `${selected.unlockedOn} 获得`
                      : '已解锁'
                    : `${Math.min(selected.progress, selected.def.target)} / ${selected.def.target}`}
                </strong>
              </div>
              <div className={styles.sheetBar} aria-hidden="true">
                <i
                  className={selected.unlocked ? styles.sheetBarDone : undefined}
                  style={{ width: `${Math.min(1, selected.progress / selected.def.target) * 100}%` }}
                />
              </div>
            </div>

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
