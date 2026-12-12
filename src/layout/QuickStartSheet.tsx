import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '@/store';
import {
  LITE_SPORTS,
  getLiteSport,
  useLiteMultiSportActivities,
  type LiteSportId,
} from '@/sports/summaryLite';
import { Sheet, SportMascot, haptic, useToast } from '@/ui';
import s from './QuickStartSheet.module.css';

export interface QuickStartSheetProps {
  open: boolean;
  onClose: () => void;
}

const SPORT_HINTS: Record<LiteSportId, string> = {
  climbing: 'V 级 · FLASH · 项目线',
  running: 'GPS 配速 · 步频心率',
  fitness: '分化组次 · 总容量',
  cycling: '均速爬升 · 功率踏频',
  hiking: '山野里程 · 累计海拔',
  swimming: '泳池趟数 · SWOLF',
};

const ORACLE_FORTUNES: Record<LiteSportId, readonly string[]> = {
  climbing: ['抱稳这颗点，上面风景更好', '别想太多，先摸上起步点再说'],
  running: ['迈出第一步，晚风就站在你这边', '配速不重要，跑起来心情就亮了'],
  fitness: ['每一组力竭，都是在给自己叠甲', '今天哪怕只练 35 分钟，也赢过躺平'],
  cycling: ['把烦心事统统甩在踏频后面', '踩出节奏，整条路都是你的主场'],
  hiking: ['山不会跑，但登顶的你更自由', '去树林里吸一口新鲜氧气，给大脑清缓存'],
  swimming: ['潜进水里，整个世界立刻静音', '顺着水波滑行，肩背一下就松开了'],
};

interface OracleDraw {
  sport: LiteSportId;
  quote: string;
  reason: string;
}

function drawWorkoutOracle(
  recentSports: Set<LiteSportId>,
  prevSport: LiteSportId | null,
  hour: number,
): OracleDraw {
  const isNight = hour >= 20 || hour < 6;
  const candidates = LITE_SPORTS.map((sp) => {
    let weight = recentSports.has(sp.id) ? 1 : 3;
    if (isNight && sp.id === 'hiking') weight = 0.4;
    if (sp.id === prevSport) weight = 0;
    return { id: sp.id, weight };
  });
  const total = candidates.reduce((acc, item) => acc + item.weight, 0);
  let r = Math.random() * (total || 1);
  let picked: LiteSportId = candidates[0].id;
  for (const c of candidates) {
    r -= c.weight;
    if (r <= 0) {
      picked = c.id;
      break;
    }
  }
  const quotes = ORACLE_FORTUNES[picked];
  const quote = quotes[Math.floor(Math.random() * quotes.length)];
  const reason = !recentSports.has(picked)
    ? '近 7 天没练过 · 交叉换换口味'
    : isNight
      ? '夜练友好 · 节奏刚好'
      : '手感正热 · 乘胜追击';
  return { sport: picked, quote, reason };
}

/** 全局中央「记录 / 开练」全运动切换面板：随时在 6 项运动间切换记录 + 今日运动灵感签 */
export default function QuickStartSheet({ open, onClose }: QuickStartSheetProps) {
  const navigate = useNavigate();
  const toast = useToast();
  const sessions = useStore((st) => st.sessions);
  const activeId = useStore((st) => st.activeSessionId);
  const startSession = useStore((st) => st.startSession);
  const endSession = useStore((st) => st.endSession);
  const extraActivities = useLiteMultiSportActivities();
  const [oracle, setOracle] = useState<OracleDraw | null>(null);

  const recentSports = useMemo(() => {
    const cutoff = Date.now() - 7 * 86_400_000;
    const set = new Set<LiteSportId>();
    for (const x of sessions) {
      if (x.startedAt >= cutoff) set.add('climbing');
    }
    for (const a of extraActivities) {
      if (a.startedAt >= cutoff) set.add(a.sport);
    }
    return set;
  }, [sessions, extraActivities]);

  const activeSession = activeId
    ? sessions.find((x) => x.id === activeId && !x.endedAt) ?? null
    : null;
  const defaultGym = sessions.find((x) => x.gym?.trim())?.gym?.trim();

  const handleSelectSport = (sport: LiteSportId) => {
    haptic('medium');
    setOracle(null);
    onClose();
    if (sport === 'climbing') {
      if (!activeSession) startSession(defaultGym ? { gym: defaultGym } : undefined);
      navigate('/log');
      return;
    }
    navigate(`/sports?focus=${sport}&record=1`);
  };

  const handleDrawOracle = () => {
    haptic('medium');
    setOracle((prev) => drawWorkoutOracle(recentSports, prev?.sport ?? null, new Date().getHours()));
  };

  const handleEndActive = () => {
    if (!activeSession) return;
    haptic('success');
    endSession(activeSession.id);
    toast('已结束上次攀岩记录，现在可自由切换任意运动', { tone: 'paper' });
  };

  const openWatchMode = () => {
    haptic('medium');
    setOracle(null);
    onClose();
    navigate('/watch');
  };

  const openWatchImport = () => {
    haptic('light');
    setOracle(null);
    onClose();
    navigate('/sports?watch=1');
  };

  const oracleMeta = oracle ? getLiteSport(oracle.sport) : null;

  return (
    <Sheet
      open={open}
      onClose={() => {
        setOracle(null);
        onClose();
      }}
      surface="paper"
      title="今天开练哪一项？"
      subtitle="6 项运动自由切换 · 纠结时可抽一支今日运动签"
    >
      <div className={s.body}>
        {/* 进行中攀岩提示条：可一键继续或直接结束，不再锁死其他运动入口 */}
        {activeSession && (
          <div className={s.liveBanner}>
            <div className={s.liveBannerInfo}>
              <span className={s.livePill}>
                <span className={s.liveDot} aria-hidden="true" />
                LIVE · 攀岩进行中
              </span>
              <strong className={s.liveGym}>
                {activeSession.gym || '未命名岩馆'} · 已记 {activeSession.climbs.length} 条线
              </strong>
            </div>
            <div className={s.liveActions}>
              <button
                type="button"
                className={s.liveResumeBtn}
                onClick={() => handleSelectSport('climbing')}
              >
                继续攀岩 →
              </button>
              <button
                type="button"
                className={s.liveEndBtn}
                onClick={handleEndActive}
              >
                结束本场
              </button>
            </div>
          </div>
        )}

        {/* 全 6 项运动对称 2×3 切换网格 */}
        <div className={s.sportGrid} role="group" aria-label="选择要记录的运动项目">
          {LITE_SPORTS.map((sp) => {
            const isLiveClimb = sp.id === 'climbing' && Boolean(activeSession);
            const isOracleHit = oracle?.sport === sp.id;
            return (
              <button
                key={sp.id}
                type="button"
                className={`${s.sportTile} ${isLiveClimb ? s.sportTileLive : ''} ${isOracleHit ? s.sportTileOracle : ''}`}
                onClick={() => handleSelectSport(sp.id)}
              >
                <span
                  className={s.sportDot}
                  style={{ background: sp.softBg }}
                  aria-hidden="true"
                >
                  <SportMascot sport={sp.id} size={32} />
                </span>
                <span className={s.sportCopy}>
                  <span className={s.sportNameRow}>
                    <strong className={s.sportName}>{sp.name}</strong>
                    {isLiveClimb && <em className={s.liveTag}>进行中</em>}
                  </span>
                  <span className={s.sportHint}>{SPORT_HINTS[sp.id]}</span>
                </span>
              </button>
            );
          })}
        </div>

        {/* 纠结练啥？今日运动灵感签 */}
        {oracle && oracleMeta ? (
          <div className={s.oracleCard} role="status" aria-live="polite">
            <div className={s.oracleTop}>
              <span className={s.oracleMascot} style={{ background: oracleMeta.softBg }} aria-hidden="true">
                <SportMascot sport={oracle.sport} size={42} floating />
              </span>
              <div className={s.oracleCopy}>
                <span className={s.oracleReason}>{oracle.reason}</span>
                <strong className={s.oracleTitle}>今日运动签 · {oracleMeta.name}</strong>
                <p className={s.oracleQuote}>「{oracle.quote}」</p>
              </div>
            </div>
            <div className={s.oracleActions}>
              <button
                type="button"
                className={s.oracleGoBtn}
                onClick={() => handleSelectSport(oracle.sport)}
              >
                就练{oracleMeta.name} →
              </button>
              <button
                type="button"
                className={s.oracleRerollBtn}
                onClick={handleDrawOracle}
              >
                换一签
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className={s.oracleTrigger} onClick={handleDrawOracle}>
            <span className={s.oracleTriggerLeft}>
              <span className={s.oracleDice} aria-hidden="true">✦</span>
              <span>纠结今天练啥？抽一支今日运动签</span>
            </span>
            <span className={s.oracleTriggerTag}>帮我选 ›</span>
          </button>
        )}

        {/* 手表表端与文件导入双入口 */}
        <div className={s.watchRow}>
          <button type="button" className={s.watchBtnDark} onClick={openWatchMode}>
            <span>手表表端打卡</span>
            <span className={s.watchSub}>BLE 心率 ›</span>
          </button>
          <button type="button" className={s.watchBtnLite} onClick={openWatchImport}>
            <span>导入手表文件</span>
            <span className={s.importSub}>.TCX / .GPX ›</span>
          </button>
        </div>
      </div>
    </Sheet>
  );
}
