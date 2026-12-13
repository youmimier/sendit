import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useStore } from '@/store';
import { copyText } from '@/lib/backup';
import { totals } from '@/lib/stats';
import {
  ALL_SPORTS,
  EXTENDED_SPORT_IDS,
  analyzeAllSports,
  buildUnifiedTimeline,
  computeMultiSportProfile,
  getSportMeta,
  getSportPlugin,
} from '@/sports/registry';
import { useSportStore } from '@/sports/store';
import { publishActivityToCommunity } from '@/sports/share';
import {
  formatDurationShort,
  type ExtendedSportType,
  type SportType,
} from '@/sports/types';
import {
  Card,
  SegmentedControl,
  SportMascot,
  StickyGlassBar,
  haptic,
  useToast,
} from '@/ui';
import { SportRecordSheet } from './SportRecordSheet';
import { MultiSportWatchSheet } from './MultiSportWatchSheet';
import { CloudSyncSheet } from './CloudSyncSheet';
import { ActivityPosterSheet } from './ActivityPosterSheet';
import { StravaSyncSheet } from './StravaSyncSheet';
import {
  consumeStravaHashCallback,
  fetchStravaRecentActivities,
  ingestStravaActivities,
  readStravaConnection,
  saveStravaConnection,
  type StravaConnection,
} from '@/sports/strava';
import s from './Sports.module.css';

type HubTab = 'timeline' | 'insights' | 'profile';

export default function SportsHubPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [params, setParams] = useSearchParams();

  const climbingSessions = useStore((st) => st.sessions);
  const importWatchSession = useStore((st) => st.importWatchSession);
  const activities = useSportStore((st) => st.activities);
  const addActivity = useSportStore((st) => st.addActivity);
  const removeActivity = useSportStore((st) => st.removeActivity);
  const loadDemoMultiSport = useSportStore((st) => st.loadDemoMultiSport);

  const [selectedSport, setSelectedSport] = useState<SportType | 'all'>(() => {
    const f = params.get('focus');
    if (f && (f === 'climbing' || EXTENDED_SPORT_IDS.includes(f as ExtendedSportType))) {
      return f as SportType;
    }
    return 'all';
  });
  const [tab, setTab] = useState<HubTab>(() => {
    const t = params.get('tab');
    return t === 'insights' || t === 'profile' ? t : 'timeline';
  });
  const [recordSport, setRecordSport] = useState<ExtendedSportType | null>(() => {
    const f = params.get('focus');
    if (params.get('record') === '1' && f && EXTENDED_SPORT_IDS.includes(f as ExtendedSportType)) {
      return f as ExtendedSportType;
    }
    return null;
  });
  const [watchOpen, setWatchOpen] = useState(() => Boolean(params.get('watch') || params.get('sport')));
  const [watchSearch, setWatchSearch] = useState<string | null>(
    () => (params.get('watch') || params.get('sport') ? params.toString() : null),
  );
  const [syncOpen, setSyncOpen] = useState(false);
  const [stravaOpen, setStravaOpen] = useState(() => params.get('strava') === '1');
  const [stravaConn, setStravaConn] = useState<StravaConnection | null>(() => readStravaConnection());
  const [posterActId, setPosterActId] = useState<string | null>(null);
  const posterActivity = useMemo(
    () => (posterActId ? activities.find((a) => a.id === posterActId) ?? null : null),
    [posterActId, activities],
  );

  useEffect(() => {
    const f = params.get('focus');
    if (f && (f === 'climbing' || EXTENDED_SPORT_IDS.includes(f as ExtendedSportType))) {
      setSelectedSport(f as SportType);
    }
    const t = params.get('tab');
    if (t === 'insights' || t === 'profile' || t === 'timeline') {
      setTab(t);
    }
    if (params.get('record') === '1' && f && EXTENDED_SPORT_IDS.includes(f as ExtendedSportType)) {
      setRecordSport(f as ExtendedSportType);
      const next = new URLSearchParams(params);
      next.delete('record');
      setParams(next, { replace: true });
    }
    if (params.get('watch') || params.get('sport')) {
      setWatchSearch(params.toString());
      setWatchOpen(true);
    }
    if (params.get('strava') === '1') {
      setStravaOpen(true);
      const next = new URLSearchParams(params);
      next.delete('strava');
      setParams(next, { replace: true });
    }
  }, [params, setParams]);

  // 处理 Cloudflare Worker OAuth 授权回调 (#strava_auth=...)，以及已绑定后的后台自动静默同步
  useEffect(() => {
    const cb = consumeStravaHashCallback();
    if (cb.error) {
      toast(`Strava 授权失败：${cb.error}`, { tone: 'neutral' });
      setStravaOpen(true);
      return;
    }
    const targetConn = cb.connected ?? readStravaConnection();
    if (cb.connected) {
      setStravaConn(cb.connected);
      setStravaOpen(true);
      toast(`已绑定 Strava：${cb.connected.athleteName || '运动者'}，正在拉取最近运动…`, {
        tone: 'flash',
      });
    }
    if (!targetConn) return;
    const shouldAuto =
      Boolean(cb.connected) ||
      (targetConn.mode === 'oauth' &&
        (targetConn.autoSyncOnOpen ?? true) &&
        Date.now() - (targetConn.lastSyncAt ?? 0) > 10 * 60_000);
    if (!shouldAuto) return;

    let cancelled = false;
    void fetchStravaRecentActivities(targetConn, 30)
      .then(({ conn: fresh, activities: rawList }) => {
        if (cancelled) return;
        const res = ingestStravaActivities({
          rawList,
          existingClimbing: useStore.getState().sessions,
          existingExtended: useSportStore.getState().activities,
          importClimbing: importWatchSession,
          addExtended: addActivity,
        });
        const updated: StravaConnection = { ...fresh, lastSyncAt: res.syncedAt };
        saveStravaConnection(updated);
        setStravaConn(updated);
        const added = res.addedClimbing + res.addedExtended;
        if (added > 0) {
          haptic('success');
          toast(`Strava 已自动同步 ${added} 场手表运动`, { tone: 'flash' });
        }
      })
      .catch(() => {
        // 静默自动同步失败不打扰，用户打开抽屉可查看详情
      });
    return () => {
      cancelled = true;
    };
  }, [addActivity, importWatchSession, toast]);

  const profile = useMemo(
    () => computeMultiSportProfile(climbingSessions, activities),
    [climbingSessions, activities],
  );
  const climbingStat = useMemo(() => totals(climbingSessions), [climbingSessions]);

  const timeline = useMemo(
    () => buildUnifiedTimeline(climbingSessions, activities, selectedSport),
    [climbingSessions, activities, selectedSport],
  );

  const insights = useMemo(
    () => analyzeAllSports(climbingSessions, activities),
    [climbingSessions, activities],
  );

  const selectedAggregate = useMemo(() => {
    if (selectedSport === 'all' || selectedSport === 'climbing') return null;
    const subset = activities.filter((a) => a.sport === selectedSport);
    return getSportPlugin(selectedSport).aggregate(subset as never);
  }, [selectedSport, activities]);

  const openRecord = (sp?: ExtendedSportType) => {
    haptic('medium');
    const target: ExtendedSportType =
      sp ?? (selectedSport !== 'all' && selectedSport !== 'climbing' ? selectedSport : 'running');
    setRecordSport(target);
  };

  const handleShareToCommunity = (actId: string) => {
    const act = activities.find((a) => a.id === actId);
    if (!act) return;
    haptic('success');
    const res = publishActivityToCommunity(act);
    toast(
      res.ok ? '已发布到「MiGo 搭子社区」动态流' : '发布受限，请稍后再试',
      { tone: res.ok ? 'flash' : 'neutral' },
    );
  };

  const handleCopyShareText = async (actId: string) => {
    const act = activities.find((a) => a.id === actId);
    if (!act) return;
    haptic('light');
    const text = getSportPlugin(act.sport).formatShareText(act as never);
    const ok = await copyText(text);
    toast(ok ? '运动战绩文案已复制，发给好友或小红书吧！' : '复制受限，请稍后重试', {
      tone: ok ? 'paper' : 'neutral',
    });
  };

  const maxSportCount = Math.max(1, ...Object.values(profile.perSportCounts));

  return (
    <div className={s.page}>
      <StickyGlassBar
        title="多运动智能中心"
        leading={<SportMascot sport={selectedSport === 'all' ? 'running' : selectedSport} size={24} />}
        trailing={
          <button
            type="button"
            className={s.stickyQuickBtn}
            onClick={() => openRecord()}
          >
            + 记一场
          </button>
        }
      />

      {/* ---------- 顶栏（主导航 Tab 2：直连攀岩日记 + 云同步） ---------- */}
      <header className={s.header}>
        <div className={s.topRow}>
          <Link to="/schedule" className={s.backBtn} onClick={() => haptic('light')}>
            <span>运动日程</span>
          </Link>
          <button
            type="button"
            className={s.syncPill}
            onClick={() => {
              haptic('light');
              setSyncOpen(true);
            }}
          >
            离线备份 · 云同步
          </button>
        </div>
        <h1 className={s.title}>多运动智能中心</h1>
      </header>

      {/* ---------- 精炼黑金 Apple Fitness 综合体能卡（紧凑首屏，直奔记录流） ---------- */}
      <section className={s.heroCard} aria-label="多运动综合体能概览">
        <div className={s.heroTop}>
          <div className={s.heroCopy}>
            <span className={s.heroKicker}>
              {selectedSport === 'all'
                ? 'MIGO · ALL-SPORT SUMMARY'
                : `MIGO · ${selectedSport.toUpperCase()}`}
            </span>
            <h2 className={s.heroTitle}>
              {selectedSport === 'all'
                ? `Lv.${profile.athleteLevel} ${profile.athleteTitle}`
                : `${getSportMeta(selectedSport).name}档案`}
            </h2>
            <p className={s.heroSub}>
              {selectedSport === 'all' ? (
                <>
                  覆盖 <strong>{profile.activeSportCount}/6</strong> 项运动 · 近 7 天活跃{' '}
                  <strong>{profile.recent7dCount}</strong> 次
                </>
              ) : (
                getSportMeta(selectedSport).tagline
              )}
            </p>
          </div>
          <div className={s.heroMascot} aria-hidden="true">
            <SportMascot
              sport={selectedSport === 'all' ? 'running' : selectedSport}
              size={68}
              floating
            />
          </div>
        </div>

        <div className={s.heroMetrics}>
          <div className={s.heroTile}>
            <strong>{profile.totalActivities}</strong>
            <span>总运动次</span>
          </div>
          <div className={s.heroTile}>
            <strong>{formatDurationShort(profile.totalDurationSec)}</strong>
            <span>总时长</span>
          </div>
          <div className={s.heroTile}>
            <strong>{profile.totalCalories}</strong>
            <span>消耗 kcal</span>
          </div>
          <div className={s.heroTile}>
            <strong>{profile.activeDays}</strong>
            <span>活跃天</span>
          </div>
        </div>
      </section>

      {/* ---------- 6 项运动切换条（模块化可扩展） ---------- */}
      <div className={s.sportStrip} role="tablist" aria-label="选择运动项目">
        <button
          type="button"
          role="tab"
          aria-selected={selectedSport === 'all'}
          className={`${s.sportPill} ${selectedSport === 'all' ? s.sportPillOn : ''}`}
          onClick={() => {
            haptic('light');
            setSelectedSport('all');
          }}
        >
          <span>全部</span>
          <em className={s.sportCount}>{profile.totalActivities}</em>
        </button>
        {ALL_SPORTS.map((sp) => {
          const active = selectedSport === sp.id;
          return (
            <button
              key={sp.id}
              type="button"
              role="tab"
              aria-selected={active}
              className={`${s.sportPill} ${active ? s.sportPillOn : ''}`}
              style={active ? { background: sp.accent, borderColor: sp.accent, color: sp.id === 'climbing' ? '#1b1917' : '#ffffff' } : undefined}
              onClick={() => {
                haptic('light');
                setSelectedSport(sp.id);
              }}
            >
              <SportMascot sport={sp.id} size={24} />
              <span>{sp.name}</span>
              <em className={s.sportCount}>{profile.perSportCounts[sp.id]}</em>
            </button>
          );
        })}
      </div>

      {/* ---------- 选中单项时的专属聚合 KPI 卡 ---------- */}
      {selectedSport === 'climbing' && (
        <Card variant="raised" pad="md" className={s.sportFocusCard}>
          <div className={s.focusHead}>
            <div className={s.focusTitleWrap}>
              <SportMascot sport="climbing" size={44} />
              <div>
                <h2 className={s.focusTitle}>攀岩概览</h2>
                <p className={s.focusSub}>
                  累计 {climbingStat.sessions} 场 · {climbingStat.sends} 条完攀 · 最高{' '}
                  {climbingStat.hardestSend !== null ? `V${climbingStat.hardestSend}` : '—'}
                </p>
              </div>
            </div>
            <Link to="/log" className={s.focusCta} onClick={() => haptic('light')}>
              去上墙打卡 →
            </Link>
          </div>
        </Card>
      )}

      {selectedSport !== 'all' && selectedSport !== 'climbing' && selectedAggregate && (
        <Card
          variant="raised"
          pad="md"
          className={s.sportFocusCard}
          style={{ borderLeft: `4px solid ${getSportMeta(selectedSport).accent}` }}
        >
          <div className={s.focusHead}>
            <div className={s.focusTitleWrap}>
              <SportMascot sport={selectedSport} size={44} />
              <div>
                <h2 className={s.focusTitle}>
                  {getSportMeta(selectedSport).name}概览
                </h2>
                <p className={s.focusSub}>
                  {selectedAggregate.bestRecord ?? getSportMeta(selectedSport).tagline}
                </p>
              </div>
            </div>
            <button
              type="button"
              className={s.focusCtaBtn}
              onClick={() => openRecord(selectedSport)}
            >
              + 记{getSportMeta(selectedSport).name}
            </button>
          </div>
          <div className={s.kpiGrid} data-cols={selectedAggregate.kpis.length === 4 ? '2' : '3'}>
            {selectedAggregate.kpis.map((k) => (
              <div key={k.label} className={s.kpiTile}>
                <strong>
                  {k.value}
                  {k.unit ? <small>{k.unit}</small> : null}
                </strong>
                <span>{k.label}</span>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* ---------- 顶部三主操作（记一场 / Strava 云同步 / 文件导入） ---------- */}
      <div className={s.quickActions} role="group" aria-label="多运动快捷操作">
        <button
          type="button"
          className={`${s.quickBtn} ${s.quickBtnPrimary}`}
          onClick={() => openRecord()}
        >
          + 记一场运动
        </button>
        <button
          type="button"
          className={`${s.quickBtn} ${stravaConn ? s.quickBtnStravaOn : ''}`}
          onClick={() => {
            haptic('light');
            setStravaOpen(true);
          }}
        >
          {stravaConn ? 'Strava 已连' : 'Strava 云同步'}
        </button>
        <button
          type="button"
          className={s.quickBtn}
          onClick={() => {
            haptic('light');
            setWatchSearch(null);
            setWatchOpen(true);
          }}
        >
          手表文件导入
        </button>
      </div>

      {/* ---------- 3 频道切换 ---------- */}
      <SegmentedControl<HubTab>
        label="多运动频道"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'timeline', label: `运动记录 (${timeline.length})` },
          { value: 'insights', label: 'AI 分析与报告' },
          { value: 'profile', label: '6 项运动档案' },
        ]}
      />

      {/* ==================== Tab 1: 统一运动记录时间线 ==================== */}
      {tab === 'timeline' && (
        <section className={s.list} aria-label="统一运动记录">
          {timeline.length === 0 ? (
            <Card variant="raised" pad="md" className={s.emptyCard}>
              <h3 className={s.emptyTitle}>
                {selectedSport === 'all'
                  ? '还没有多运动记录'
                  : `还没有「${getSportMeta(selectedSport).name}」记录`}
              </h3>
              <p className={s.emptySub}>
                支持实时 GPS/计时采集、手动速记，或导入 Apple Watch / 佳明 / 高驰 / 华为运动文件自动识别。
              </p>
              <div className={s.emptyBtns}>
                <button
                  type="button"
                  className={s.emptyPrimary}
                  onClick={() =>
                    selectedSport === 'climbing' ? navigate('/log') : openRecord()
                  }
                >
                  {selectedSport === 'climbing' ? '去攀岩打卡' : '+ 立即记录一场'}
                </button>
                <button
                  type="button"
                  className={s.emptyGhost}
                  onClick={() => {
                    haptic('success');
                    loadDemoMultiSport();
                    toast('已载入 5 项运动真实格式示例数据！', { tone: 'flash' });
                  }}
                >
                  载入 5 项示例体验
                </button>
              </div>
            </Card>
          ) : (
            timeline.map((item) => {
              const meta = getSportMeta(item.sport);
              const isClimb = item.sport === 'climbing' && item.rawClimbingId;
              return (
                <Card
                  key={item.id}
                  variant="raised"
                  pad="md"
                  className={s.actCard}
                  style={{ borderLeft: `4px solid ${meta.accent}` }}
                >
                  <div className={s.actHead}>
                    <div className={s.actTitleGroup}>
                      <SportMascot sport={item.sport} size={32} />
                      <span
                        className={s.sportTag}
                        style={{ background: meta.softBg, color: item.sport === 'climbing' ? '#574a00' : meta.accent }}
                      >
                        {meta.name}
                      </span>
                      <strong className={s.actTitle}>{item.title}</strong>
                    </div>
                    <span className={s.actDate}>{item.date}</span>
                  </div>

                  <p className={s.actSub}>{item.subtitle}</p>

                  <div className={s.kpiGrid} data-cols={item.kpis.length === 4 ? '2' : '3'}>
                    {item.kpis.map((k) => (
                      <div key={k.label} className={s.kpiTile}>
                        <strong>
                          {k.value}
                          {k.unit ? <small>{k.unit}</small> : null}
                        </strong>
                        <span>{k.label}</span>
                      </div>
                    ))}
                  </div>

                  <div className={s.actFoot}>
                    <span className={s.tracePill}>
                      来源：{item.sourceLabel}
                      {item.avgHr ? ` · ${item.avgHr}bpm` : ''}
                      {item.calories ? ` · ${item.calories}kcal` : ''}
                    </span>

                    <div className={s.actBtns}>
                      {isClimb ? (
                        <Link
                          to={`/session/${item.rawClimbingId}`}
                          className={s.smallLink}
                          onClick={() => haptic('light')}
                        >
                          查看详情 →
                        </Link>
                      ) : (
                        <>
                          <button
                            type="button"
                            className={s.smallActBtn}
                            onClick={() => {
                              haptic('light');
                              setPosterActId(item.id);
                            }}
                          >
                            海报
                          </button>
                          <button
                            type="button"
                            className={s.smallActBtn}
                            onClick={() => handleShareToCommunity(item.id)}
                          >
                            发社区
                          </button>
                          <button
                            type="button"
                            className={s.smallActBtn}
                            onClick={() => void handleCopyShareText(item.id)}
                          >
                            复制
                          </button>
                          <button
                            type="button"
                            className={s.smallDelBtn}
                            onClick={() => {
                              haptic('light');
                              removeActivity(item.id);
                              toast('已删除该条运动记录（同步墓碑已记录）', { tone: 'neutral' });
                            }}
                          >
                            删除
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </Card>
              );
            })
          )}
        </section>
      )}

      {/* ==================== Tab 2: AI 智能分析与多运动成长报告 ==================== */}
      {tab === 'insights' && (
        <section className={s.list} aria-label="AI 智能分析与成长报告">
          <Card variant="raised" pad="md" className={s.reportCard}>
            <div className={s.reportHead}>
              <h2 className={s.reportTitle}>多运动成长分布报告</h2>
              <span className={s.reportSub}>
                总计 {profile.totalActivities} 场 · {formatDurationShort(profile.totalDurationSec)}
              </span>
            </div>
            <div className={s.barList}>
              {ALL_SPORTS.map((sp) => {
                const count = profile.perSportCounts[sp.id];
                const pct = count > 0 ? Math.max(10, Math.round((count / maxSportCount) * 100)) : 4;
                return (
                  <div key={sp.id} className={s.barRow}>
                    <span className={s.barLbl}>
                      <SportMascot sport={sp.id} size={22} />
                      <span>{sp.name}</span>
                    </span>
                    <div className={s.barTrack}>
                      <div
                        className={s.barFill}
                        style={{ width: `${pct}%`, background: count > 0 ? sp.accent : 'var(--surface-3)' }}
                      />
                    </div>
                    <span className={s.barVal}>{count} 次</span>
                  </div>
                );
              })}
            </div>
          </Card>

          {insights.map((ins) => {
            const spMeta = ins.sport === 'all' ? null : getSportMeta(ins.sport);
            return (
              <Card
                key={ins.id}
                variant="raised"
                pad="md"
                className={`${s.insightCard} ${s[`tone_${ins.tone}`]}`}
              >
                <div className={s.insightHead}>
                  <span className={s.insightBadge}>
                    {spMeta ? `${spMeta.name}专项 AI` : '跨运动总教练'}
                  </span>
                  <span className={s.insightBasis}>{ins.basis}</span>
                </div>
                <h3 className={s.insightTitle}>{ins.title}</h3>
                <p className={s.insightDetail}>{ins.detail}</p>
                <p className={s.insightAction}>建议：{ins.action}</p>
              </Card>
            );
          })}
        </section>
      )}

      {/* ==================== Tab 3: 6 项运动独立档案网格 ==================== */}
      {tab === 'profile' && (
        <section className={s.profileGrid} aria-label="6 项运动档案">
          {/* 攀岩档案 */}
          <Card variant="raised" pad="md" className={s.profileCard}>
            <div className={s.profileHead}>
              <span className={s.sportTag} style={{ background: '#FFF5C2', color: '#574a00' }}>
                攀岩
              </span>
              <span className={s.profileCount}>{climbingStat.sessions} 场</span>
            </div>
            <div className={s.profileMascotRow}>
              <SportMascot sport="climbing" size={58} />
              <span className={s.profileMascotName}>CLIMBING</span>
            </div>
            <p className={s.profileMain}>
              {climbingStat.sends} 条完攀 · 最高{' '}
              {climbingStat.hardestSend !== null ? `V${climbingStat.hardestSend}` : '—'}
            </p>
            <p className={s.profileSub}>
              FLASH 率 {climbingStat.climbs > 0 ? `${Math.round(climbingStat.flashRate * 100)}%` : '—'}
            </p>
            <Link to="/log" className={s.profileAction} onClick={() => haptic('light')}>
              进入攀岩记录 →
            </Link>
          </Card>

          {/* 5 项扩展运动独立档案 */}
          {EXTENDED_SPORT_IDS.map((id) => {
            const plugin = getSportPlugin(id);
            const subset = activities.filter((a) => a.sport === id);
            const agg = plugin.aggregate(subset as never);
            return (
              <Card key={id} variant="raised" pad="md" className={s.profileCard}>
                <div className={s.profileHead}>
                  <span className={s.sportTag} style={{ background: plugin.softBg, color: plugin.accent }}>
                    {plugin.name}
                  </span>
                  <span className={s.profileCount}>{agg.count} 场</span>
                </div>
                <div className={s.profileMascotRow}>
                  <SportMascot sport={id} size={58} />
                  <span className={s.profileMascotName}>{id.toUpperCase()}</span>
                </div>
                <p className={s.profileMain}>
                  {agg.kpis[0]?.label} {agg.kpis[0]?.value}
                  {agg.kpis[0]?.unit ?? ''}
                </p>
                <p className={s.profileSub}>
                  {agg.bestRecord ?? plugin.tagline}
                </p>
                <button
                  type="button"
                  className={s.profileActionBtn}
                  onClick={() => openRecord(id)}
                >
                  + 记录{plugin.name}
                </button>
              </Card>
            );
          })}
        </section>
      )}

      {/* ---------- 3 个核心抽屉 ---------- */}
      {recordSport && (
        <SportRecordSheet
          open={Boolean(recordSport)}
          sport={recordSport}
          onClose={() => setRecordSport(null)}
          onSaved={(id) => {
            setPosterActId(id);
          }}
        />
      )}

      <ActivityPosterSheet
        activity={posterActivity}
        onClose={() => setPosterActId(null)}
      />

      <MultiSportWatchSheet
        open={watchOpen}
        shortcutSearch={watchSearch}
        onClose={() => {
          setWatchOpen(false);
          setWatchSearch(null);
          if (params.get('watch') || params.get('sport')) {
            setParams(new URLSearchParams(), { replace: true });
          }
        }}
        onSavedClimbing={(sid) => navigate(`/session/${sid}`)}
      />

      <CloudSyncSheet open={syncOpen} onClose={() => setSyncOpen(false)} />

      <StravaSyncSheet
        open={stravaOpen}
        onClose={() => setStravaOpen(false)}
        connection={stravaConn}
        onConnectionChange={setStravaConn}
      />
    </div>
  );
}
