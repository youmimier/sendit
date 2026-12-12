import { useNavigate } from 'react-router-dom';
import { useStore } from '@/store';
import { LITE_SPORTS, type LiteSportId } from '@/sports/summaryLite';
import { Sheet, SportMascot, haptic } from '@/ui';
import s from './QuickStartSheet.module.css';

export interface QuickStartSheetProps {
  open: boolean;
  onClose: () => void;
}

const OTHER_SPORTS = LITE_SPORTS.filter(
  (x): x is (typeof LITE_SPORTS)[number] & { id: Exclude<LiteSportId, 'climbing'> } => x.id !== 'climbing',
);

const SHORT_HINT: Record<Exclude<LiteSportId, 'climbing'>, string> = {
  running: 'GPS 配速 · 步频心率',
  fitness: '分化组次 · 总容量',
  cycling: '均速爬升 · 功率踏频',
  hiking: '山野里程 · 累计海拔',
  swimming: '泳池趟数 · SWOLF 效率',
};

/** 全局中央「＋开练」速启面板：一键开爬 / 手表表端 / 5 项耐力力量直达录入 / 手表导入 */
export default function QuickStartSheet({ open, onClose }: QuickStartSheetProps) {
  const navigate = useNavigate();
  const sessions = useStore((st) => st.sessions);
  const activeId = useStore((st) => st.activeSessionId);
  const startSession = useStore((st) => st.startSession);

  const hasActive = Boolean(activeId) && sessions.some((x) => x.id === activeId && !x.endedAt);
  const defaultGym = sessions.find((x) => x.gym?.trim())?.gym?.trim();

  const startClimbing = () => {
    haptic('medium');
    if (!hasActive) startSession(defaultGym ? { gym: defaultGym } : undefined);
    onClose();
    navigate('/log');
  };

  const openWatchMode = () => {
    haptic('medium');
    onClose();
    navigate('/watch');
  };

  const startOtherSport = (sport: Exclude<LiteSportId, 'climbing'>) => {
    haptic('medium');
    onClose();
    navigate(`/sports?focus=${sport}&record=1`);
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
      title="今天开练哪一项？"
      subtitle="点一下直接开记 · 全部自动纳入 MiGo 香蕉派档案"
    >
      <div className={s.body}>
        <div className={s.featuredGrid}>
          <button type="button" className={`${s.featCard} ${s.featClimb}`} onClick={startClimbing}>
            <span className={s.featKicker}>BOULDERING</span>
            <strong className={s.featTitle}>{hasActive ? '继续攀岩上墙' : '开始攀岩上墙'}</strong>
            <span className={s.featSub}>{defaultGym || '选岩馆 · 记 V 级与 FLASH'}</span>
          </button>

          <button type="button" className={`${s.featCard} ${s.featWatch}`} onClick={openWatchMode}>
            <span className={s.featKicker}>WATCH MODE</span>
            <strong className={s.featTitle}>手表表端打卡</strong>
            <span className={s.featSub}>免掏手机 · BLE 实时心率</span>
          </button>
        </div>

        <span className={s.sectionLbl}>跑步 · 健身 · 骑行 · 徒步 · 游泳（1 步直达记录）</span>

        <div className={s.sportGrid}>
          {OTHER_SPORTS.map((sp, idx) => (
            <button
              key={sp.id}
              type="button"
              className={`${s.sportTile} ${idx === OTHER_SPORTS.length - 1 ? s.sportTileWide : ''}`}
              onClick={() => startOtherSport(sp.id)}
            >
              <span
                className={s.sportDot}
                style={{ background: sp.softBg }}
                aria-hidden="true"
              >
                <SportMascot sport={sp.id} size={30} />
              </span>
              <span className={s.sportCopy}>
                <strong className={s.sportName}>{sp.name}</strong>
                <span className={s.sportHint}>{SHORT_HINT[sp.id]}</span>
              </span>
            </button>
          ))}
        </div>

        <button type="button" className={s.importBar} onClick={openWatchImport}>
          <span>导入手表文件（自动识别 6 项运动）</span>
          <span className={s.importSub}>.TCX / .GPX ›</span>
        </button>
      </div>
    </Sheet>
  );
}
