import { useMemo, useState } from 'react';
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
import styles from './Badges.module.css';

const TIER_CN: Record<string, string> = { common: '普通', rare: '稀有', epic: '史诗' };

function BadgeCard({ state, onClick }: { state: BadgeState; onClick: () => void }) {
  const { def, unlocked, progress, unlockedOn } = state;
  const ratio = Math.max(0, Math.min(1, progress / def.target));

  return (
    <button
      type="button"
      className={`${styles.card} ${unlocked ? `${styles.unlocked} ${styles[`tierBg_${def.tier}`]}` : styles.locked}`}
      onClick={onClick}
    >
      {!unlocked && (
        <span className={`${styles.tierDot} ${styles[`tier_${def.tier}`]}`} aria-hidden="true" />
      )}
      <span className={styles.cardIcon}>
        <BadgeIcon icon={def.icon} size={32} />
      </span>
      <span className={styles.cardName}>{def.name}</span>
      <span className={styles.cardEn}>{def.en}</span>
      {unlocked ? (
        <span className={styles.cardDate}>{unlockedOn ?? '已解锁'}</span>
      ) : (
        <>
          <span className={styles.cardBar} aria-hidden="true">
            <i style={{ width: `${ratio * 100}%` }} />
          </span>
          <span className={styles.cardProgress}>{progress}/{def.target}</span>
        </>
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

  const ratio = states.length === 0 ? 0 : unlocked.length / states.length;

  return (
    <div className={styles.page}>
      <PageHeader
        kicker="SEND IT. / BADGES"
        title="徽章"
        subtitle="每一块徽章，都是在墙上待过的证据。"
      />

      <Card variant="raised" pad="md" className={styles.summary} aria-label="解锁进度">
        <div className={styles.summaryTop}>
          <span className={styles.summaryNum}>
            {unlocked.length}
            <small> / {states.length}</small>
          </span>
          <span className={styles.summaryLabel}>已解锁</span>
        </div>
        <div className={styles.summaryBar} aria-hidden="true">
          <i style={{ width: `${ratio * 100}%` }} />
        </div>
        {unlocked.length === 0 && (
          <div className={styles.summaryEmpty}>
            <span className={styles.summaryHint}>第一块徽章就在第一条线后面。</span>
            <Link to="/log" className={styles.link}>去爬一条 →</Link>
          </div>
        )}
      </Card>

      <section className={styles.section} aria-labelledby="unlocked-title">
        <SectionHeader
          title={<span id="unlocked-title">已解锁</span>}
          meta={`${unlocked.length}`}
        />
        {unlocked.length > 0 ? (
          <div className={styles.grid}>
            {unlocked.map((s) => (
              <BadgeCard key={s.def.id} state={s} onClick={() => setSelected(s)} />
            ))}
          </div>
        ) : (
          <p className={styles.placeholder}>还空着，完成第一条完攀就会亮起来。</p>
        )}
      </section>

      <section className={styles.section} aria-labelledby="locked-title">
        <SectionHeader
          title={<span id="locked-title">还差一点</span>}
          meta={`${locked.length}`}
        />
        {locked.length > 0 ? (
          <div className={styles.grid}>
            {locked.map((s) => (
              <BadgeCard key={s.def.id} state={s} onClick={() => setSelected(s)} />
            ))}
          </div>
        ) : (
          <p className={styles.placeholder}>全部拿完了，你是真的常驻。</p>
        )}
      </section>

      <p className={styles.footnote}>徽章由本地数据实时计算 · 换设备请先导出 JSON</p>

      <Sheet
        open={selected !== null}
        onClose={() => setSelected(null)}
        surface="dark"
        title={selected?.def.name}
        subtitle={selected?.def.en}
      >
        {selected && (
          <div className={styles.detail}>
            <span
              className={`${styles.sheetIcon} ${
                selected.unlocked ? styles[`sheetTier_${selected.def.tier}`] : styles.sheetLocked
              }`}
            >
              <BadgeIcon icon={selected.def.icon} size={48} />
            </span>

            <span className={styles.tierTag}>
              <i className={`${styles.tierDotInline} ${styles[`tier_${selected.def.tier}`]}`} aria-hidden="true" />
              {TIER_CN[selected.def.tier] ?? '普通'}
            </span>

            <p className={styles.sheetDesc}>{selected.def.desc}</p>

            <div className={styles.sheetProgress}>
              <div className={styles.sheetBar} aria-hidden="true">
                <i
                  className={selected.unlocked ? styles.sheetBarDone : undefined}
                  style={{ width: `${Math.min(1, selected.progress / selected.def.target) * 100}%` }}
                />
              </div>
              <span className={styles.sheetProgressText}>
                {selected.unlocked
                  ? `已解锁${selected.unlockedOn ? ` · ${selected.unlockedOn}` : ''}`
                  : `进度 ${Math.min(selected.progress, selected.def.target)} / ${selected.def.target}`}
              </span>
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
