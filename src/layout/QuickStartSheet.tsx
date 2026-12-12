import { useNavigate } from 'react-router-dom';
import { useStore } from '@/store';
import { LITE_SPORTS, type LiteSportId } from '@/sports/summaryLite';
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

/** 全局中央「记录 / 开练」全运动切换面板：随时在 6 项运动间切换记录，并支持一键继续或结束进行中的攀岩场次 */
export default function QuickStartSheet({ open, onClose }: QuickStartSheetProps) {
  const navigate = useNavigate();
  const toast = useToast();
  const sessions = useStore((st) => st.sessions);
  const activeId = useStore((st) => st.activeSessionId);
  const startSession = useStore((st) => st.startSession);
  const endSession = useStore((st) => st.endSession);

  const activeSession = activeId
    ? sessions.find((x) => x.id === activeId && !x.endedAt) ?? null
    : null;
  const defaultGym = sessions.find((x) => x.gym?.trim())?.gym?.trim();

  const handleSelectSport = (sport: LiteSportId) => {
    haptic('medium');
    onClose();
    if (sport === 'climbing') {
      if (!activeSession) startSession(defaultGym ? { gym: defaultGym } : undefined);
      navigate('/log');
      return;
    }
    navigate(`/sports?focus=${sport}&record=1`);
  };

  const handleEndActive = () => {
    if (!activeSession) return;
    haptic('success');
    endSession(activeSession.id);
    toast('已结束上次攀岩记录，现在可自由切换任意运动', { tone: 'paper' });
  };

  const openWatchMode = () => {
    haptic('medium');
    onClose();
    navigate('/watch');
  };

  const openWatchImport = () => {
    haptic('light');
    onClose();
    navigate('/sports?watch=1');
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      surface="paper"
      title="切换运动记录"
      subtitle="6 项运动自由切换 · 全部自动纳入 MiGo 香蕉派档案"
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
            return (
              <button
                key={sp.id}
                type="button"
                className={`${s.sportTile} ${isLiveClimb ? s.sportTileLive : ''}`}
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
