import { useState } from 'react';
import { useStore } from '@/store';
import { useSportStore } from '@/sports/store';
import {
  buildStravaOAuthStartUrl,
  clearStravaConnection,
  fetchStravaAthlete,
  fetchStravaRecentActivities,
  ingestStravaActivities,
  readStravaConnection,
  saveStravaConnection,
  type StravaConnection,
  type StravaSyncReport,
} from '@/sports/strava';
import { Button, Sheet, haptic, useToast } from '@/ui';
import s from './Sports.module.css';

export interface StravaSyncSheetProps {
  open: boolean;
  onClose: () => void;
  /** 外部 OAuth 回调完成后传入最新连接状态 */
  connection: StravaConnection | null;
  onConnectionChange: (next: StravaConnection | null) => void;
}

type BindTab = 'oauth' | 'token';

const WORKER_HINT_KEY = 'sendit.strava-worker-url.v1';

function readSavedWorkerUrl(): string {
  if (typeof window === 'undefined') return '';
  try {
    return window.localStorage.getItem(WORKER_HINT_KEY) || '';
  } catch {
    return '';
  }
}

const BRAND_STRAVA_TIPS = [
  { brand: '佳明 Garmin', tip: 'Garmin Connect → 设置 → 已连接应用 → 绑定 Strava，练完自动上传。' },
  { brand: '高驰 COROS', tip: 'COROS App → 我的 → 第三方应用 → 绑定 Strava，全运动自动同步。' },
  { brand: 'Apple Watch', tip: 'Strava App → 设置 → 关联其他服务 → 开启「健康」自动导入 Apple Watch 运动。' },
  { brand: '华为 / 荣耀手表', tip: '运动健康 App → 我的 → 隐私管理 → 数据分享与授权 → 绑定 Strava。' },
  { brand: '小米手环 / 手表', tip: '小米运动健康 → 我的 → 第三方数据 → 绑定 Strava，跑步/骑行/游泳自动同步。' },
] as const;

export function StravaSyncSheet({
  open,
  onClose,
  connection,
  onConnectionChange,
}: StravaSyncSheetProps) {
  const toast = useToast();
  const climbingSessions = useStore((st) => st.sessions);
  const importWatchSession = useStore((st) => st.importWatchSession);
  const activities = useSportStore((st) => st.activities);
  const addActivity = useSportStore((st) => st.addActivity);

  const [bindTab, setBindTab] = useState<BindTab>('oauth');
  const [workerUrl, setWorkerUrl] = useState(() => connection?.workerUrl || readSavedWorkerUrl());
  const [tokenInput, setTokenInput] = useState('');
  const [daysBack, setDaysBack] = useState<7 | 30 | 90>(30);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<StravaSyncReport | null>(null);
  const [workerHealth, setWorkerHealth] = useState<string | null>(null);

  const runSync = async (targetConn: StravaConnection) => {
    setBusy(true);
    setError(null);
    try {
      const { conn: fresh, activities: rawList } = await fetchStravaRecentActivities(
        targetConn,
        daysBack,
      );
      const res = ingestStravaActivities({
        rawList,
        existingClimbing: climbingSessions,
        existingExtended: activities,
        importClimbing: importWatchSession,
        addExtended: addActivity,
      });
      const updatedConn: StravaConnection = { ...fresh, lastSyncAt: res.syncedAt };
      saveStravaConnection(updatedConn);
      onConnectionChange(updatedConn);
      setReport(res);
      haptic('success');
      const added = res.addedClimbing + res.addedExtended;
      toast(
        added > 0
          ? `云端同步完成：新增 ${added} 场运动（已自动去重 ${res.skippedDuplicate} 条）`
          : `已是最新状态（拉取 ${res.totalFetched} 条，均已在本地）`,
        { tone: 'flash' },
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : '同步失败，请稍后重试');
    } finally {
      setBusy(false);
    }
  };

  const handleTestWorker = async () => {
    const clean = workerUrl.trim().replace(/\/$/, '');
    if (!clean || !/^https?:\/\//i.test(clean)) {
      setError('请输入以 https:// 开头的 Cloudflare Worker 地址');
      return;
    }
    setError(null);
    setWorkerHealth('正在检测 Worker 连通性…');
    try {
      const res = await fetch(`${clean}/health`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as { ok?: boolean; configured?: boolean };
      if (json.ok && json.configured) {
        setWorkerHealth('已连通，Strava 密钥配置正常，可以一键授权。');
      } else if (json.ok) {
        setWorkerHealth('Worker 已在线，但尚未设置 STRAVA_CLIENT_ID / SECRET。');
      } else {
        setWorkerHealth('地址可访问，但不是 MiGo Strava 代理服务。');
      }
    } catch {
      setWorkerHealth(null);
      setError('无法连接到该 Worker 地址，请检查是否已部署或拼写是否正确。');
    }
  };

  const handleStartOAuth = () => {
    const clean = workerUrl.trim().replace(/\/$/, '');
    if (!clean || !/^https?:\/\//i.test(clean)) {
      setError('请先填写你部署的 Cloudflare Worker 地址（如 https://migo-strava-proxy.xxx.workers.dev）');
      return;
    }
    haptic('medium');
    try {
      window.localStorage.setItem(WORKER_HINT_KEY, clean);
    } catch {
      // ignore
    }
    const returnUrl = `${window.location.origin}${window.location.pathname}`;
    window.location.href = buildStravaOAuthStartUrl(clean, returnUrl);
  };

  const handleBindToken = async () => {
    const clean = tokenInput.trim();
    if (!clean) {
      setError('请粘贴 Strava Access Token');
      return;
    }
    haptic('medium');
    setBusy(true);
    setError(null);
    try {
      const athlete = await fetchStravaAthlete(clean);
      const nextConn: StravaConnection = {
        mode: 'token',
        accessToken: clean,
        athleteId: athlete.id,
        athleteName: athlete.name,
        autoSyncOnOpen: false,
      };
      saveStravaConnection(nextConn);
      onConnectionChange(nextConn);
      setTokenInput('');
      toast(`已连接 Strava：${athlete.name}`, { tone: 'flash' });
      await runSync(nextConn);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Token 验证失败');
    } finally {
      setBusy(false);
    }
  };

  const handleDisconnect = () => {
    haptic('light');
    clearStravaConnection();
    onConnectionChange(null);
    setReport(null);
    setError(null);
    toast('已断开 Strava 绑定（本地已同步记录保持不变）', { tone: 'neutral' });
  };

  const toggleAutoSync = () => {
    if (!connection) return;
    haptic('light');
    const next: StravaConnection = {
      ...connection,
      autoSyncOnOpen: !(connection.autoSyncOnOpen ?? true),
    };
    saveStravaConnection(next);
    onConnectionChange(next);
  };

  const currentConn = connection ?? readStravaConnection();

  return (
    <Sheet
      open={open}
      onClose={onClose}
      surface="paper"
      title="Strava 全品牌手表云同步"
      subtitle="打通 Apple Watch · 佳明 · 高驰 · 华为 · 小米手环，网页端自动拉取全 6 项运动"
      footer={
        currentConn ? (
          <div className={s.sheetFootRow}>
            <Button variant="secondary" onClick={handleDisconnect}>
              解除绑定
            </Button>
            <Button
              variant="primary"
              className={s.sheetFootMain}
              disabled={busy}
              onClick={() => void runSync(currentConn)}
            >
              {busy ? '正在从云端同步…' : `立即同步近 ${daysBack} 天运动`}
            </Button>
          </div>
        ) : null
      }
    >
      <div className={s.sheetForm}>
        {currentConn ? (
          <>
            <div className={s.stravaConnectedCard}>
              <div className={s.stravaConnTop}>
                <span className={s.stravaBadge}>STRAVA CONNECTED</span>
                <span className={s.stravaModeTag}>
                  {currentConn.mode === 'oauth' ? 'OAuth 自动续期' : 'Token 直连'}
                </span>
              </div>
              <strong className={s.stravaAthlete}>{currentConn.athleteName || 'Strava 运动者'}</strong>
              <p className={s.stravaMeta}>
                {currentConn.lastSyncAt
                  ? `上次同步：${new Date(currentConn.lastSyncAt).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}`
                  : '已就绪 · 点击下方按钮立即拉取手表运动'}
              </p>

              <div className={s.chipWrap}>
                {([7, 30, 90] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    className={`${s.chip} ${daysBack === d ? s.chipOn : ''}`}
                    onClick={() => {
                      haptic('light');
                      setDaysBack(d);
                    }}
                  >
                    拉取近 {d} 天
                  </button>
                ))}
              </div>

              {currentConn.mode === 'oauth' && (
                <label className={s.stravaToggleRow}>
                  <input
                    type="checkbox"
                    checked={currentConn.autoSyncOnOpen ?? true}
                    onChange={toggleAutoSync}
                  />
                  <span>进入「运动」页时自动静默检查并拉取最新手表运动</span>
                </label>
              )}
            </div>

            {report && (
              <div className={s.stravaReportBox} role="status">
                <strong>本次同步完成（共拉取 {report.totalFetched} 条）</strong>
                <span>
                  新增攀岩 {report.addedClimbing} 场 · 新增多运动 {report.addedExtended} 场 · 跳过已同步 {report.skippedDuplicate} 条
                </span>
              </div>
            )}
          </>
        ) : (
          <>
            <div className={s.modeRow} role="tablist" aria-label="选择 Strava 绑定方式">
              <button
                type="button"
                role="tab"
                aria-selected={bindTab === 'oauth'}
                className={`${s.modePill} ${bindTab === 'oauth' ? s.modePillOn : ''}`}
                onClick={() => {
                  haptic('light');
                  setBindTab('oauth');
                  setError(null);
                }}
              >
                一键 OAuth 自动同步
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={bindTab === 'token'}
                className={`${s.modePill} ${bindTab === 'token' ? s.modePillOn : ''}`}
                onClick={() => {
                  haptic('light');
                  setBindTab('token');
                  setError(null);
                }}
              >
                免部署 Token 速测
              </button>
            </div>

            {bindTab === 'oauth' ? (
              <div className={s.syncCard}>
                <strong className={s.syncTitle}>Cloudflare Worker 代理地址（长期自动续期）</strong>
                <p className={s.syncSub}>
                  项目内置 <code>workers/strava-proxy</code>（免费托管在 Cloudflare Workers，3 分钟部署完成）。填入你的 Worker 地址后，手机和电脑均支持一键授权并自动续期。
                </p>
                <input
                  type="url"
                  className={s.input}
                  placeholder="https://migo-strava-proxy.你的子域.workers.dev"
                  value={workerUrl}
                  onChange={(e) => setWorkerUrl(e.target.value)}
                />
                {workerHealth && <p className={s.syncStatus}>{workerHealth}</p>}
                <div className={s.syncBtnRow}>
                  <Button variant="secondary" size="sm" onClick={() => void handleTestWorker()}>
                    检测连通性
                  </Button>
                  <Button variant="primary" size="sm" onClick={handleStartOAuth}>
                    一键授权绑定 Strava →
                  </Button>
                </div>
              </div>
            ) : (
              <div className={s.syncCard}>
                <strong className={s.syncTitle}>开发者 Access Token 直连（无需部署 Worker）</strong>
                <p className={s.syncSub}>
                  登录 Strava 网页端 <code>strava.com/settings/api</code> 复制带有 <code>activity:read_all</code> 权限的 Access Token 粘贴即可直接测试拉取真实手表运动。
                </p>
                <input
                  type="password"
                  className={s.input}
                  placeholder="粘贴 Strava Access Token"
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                />
                <Button
                  variant="primary"
                  full
                  disabled={busy}
                  onClick={() => void handleBindToken()}
                >
                  {busy ? '正在验证并拉取…' : '验证并立即同步手表运动'}
                </Button>
              </div>
            )}
          </>
        )}

        {error && <p className={s.errText} role="alert">{error}</p>}

        {/* 5 大主流手表/手环自动上传 Strava 速查 */}
        <div className={s.stravaGuideList}>
          <span className={s.fieldLbl}>如何让手表 / 手环练完自动同步到 Strava：</span>
          {BRAND_STRAVA_TIPS.map((item) => (
            <div key={item.brand} className={s.stravaGuideRow}>
              <strong>{item.brand}</strong>
              <span>{item.tip}</span>
            </div>
          ))}
        </div>
      </div>
    </Sheet>
  );
}
