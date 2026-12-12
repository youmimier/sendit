import { useState } from 'react';
import {
  downloadScheduleIcs,
  getNotificationStatus,
  requestReminderPermission,
  sendTestWatchReminder,
  type NotificationStatus,
  type WorkoutPlan,
} from '@/sports/schedule';
import { Button, Sheet, haptic, useToast } from '@/ui';
import s from './Schedule.module.css';

export interface WatchReminderSheetProps {
  open: boolean;
  plans: WorkoutPlan[];
  onClose: () => void;
}

const WATCH_GUIDES = [
  {
    brand: 'Apple Watch',
    tip: 'Safari 点「同步到手表 (.ics)」→ 添加到系统日历，Watch 自动镜像并提前震动提醒。',
  },
  {
    brand: '华为 / 荣耀手表',
    tip: '导入手机系统日历后，在「运动健康 App → 设备 → 消息通知」勾选「日历」。',
  },
  {
    brand: '佳明 Garmin',
    tip: '导入手机日历后，在「Garmin Connect → 智能通知」开启日历与浏览器通知。',
  },
  {
    brand: '高驰 COROS',
    tip: '在「COROS App → 设备 → 消息通知」勾选日历提醒，训练日准点抬腕震动。',
  },
] as const;

export function WatchReminderSheet({ open, plans, onClose }: WatchReminderSheetProps) {
  const toast = useToast();
  const [perm, setPerm] = useState<NotificationStatus>(() => getNotificationStatus());

  const activePlans = plans.filter((p) => p.watchReminder);

  const handleExportAll = () => {
    haptic('medium');
    if (plans.length === 0) {
      toast('还没有可同步的运动日程，先添加一条吧', { tone: 'neutral' });
      return;
    }
    const ok = downloadScheduleIcs(plans, 'migo-workout-schedule.ics');
    toast(
      ok
        ? `已导出 ${plans.length} 条运动日程 (.ics)，打开添加到日历即可同步手表`
        : '当前环境暂不支持文件下载',
      { tone: ok ? 'flash' : 'neutral' },
    );
  };

  const handleEnableNotification = async () => {
    haptic('light');
    const next = await requestReminderPermission();
    setPerm(next);
    if (next === 'granted') {
      toast('已开启本机通知，手表开启通知镜像后将同步震动', { tone: 'flash' });
    } else if (next === 'denied') {
      toast('通知权限被关闭，可在系统浏览器设置中重新开启', { tone: 'neutral' });
    } else {
      toast('当前浏览器不支持网页通知，建议使用上方 .ics 日历同步手表', { tone: 'neutral' });
    }
  };

  const handleTest = async () => {
    haptic('success');
    if (perm !== 'granted') {
      const next = await requestReminderPermission();
      setPerm(next);
      if (next !== 'granted') {
        toast('未授予通知权限，请先允许通知或使用 .ics 日历同步', { tone: 'neutral' });
        return;
      }
    }
    const ok = await sendTestWatchReminder('climbing');
    toast(
      ok ? '已发送测试提醒，请留意手机与手表震动' : '发送受限，请确认系统未开启勿扰模式',
      { tone: ok ? 'paper' : 'neutral' },
    );
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      surface="paper"
      title="手表运动提醒设置"
      subtitle="双通道直达手腕：系统日历 .ics 离线稳推 + 通知实时镜像"
      footer={
        <Button variant="primary" full onClick={handleExportAll}>
          一键同步全部日程到手表（{plans.length} 条 .ics）
        </Button>
      }
    >
      <div className={s.sheetForm}>
        {/* 通道 1：.ics 系统日历同步（最稳） */}
        <div className={s.guideBlock}>
          <div className={s.guideHead}>
            <span className={s.guideTag}>推荐 · 息屏也准点</span>
            <strong className={s.guideTitle}>日历日程同步至手表 (.ics)</strong>
          </div>
          <p className={s.guideDesc}>
            包含全部运动时间、每周重复规则与提前震动闹钟（VALARM）。导入手机系统日历后，即使关闭网页、手机息屏，手表仍会准点震动提醒。
          </p>
          <div className={s.guideStat}>
            当前已开启手表提醒的计划：<strong>{activePlans.length} 条</strong>
          </div>
        </div>

        {/* 通道 2：本机通知镜像 + 实测 */}
        <div className={s.guideBlock}>
          <div className={s.guideHead}>
            <span className={s.guideTagLight}>实时镜像</span>
            <strong className={s.guideTitle}>本机推送通知与手表测试</strong>
          </div>
          <p className={s.guideDesc}>
            状态：{perm === 'granted' ? '已授权' : perm === 'denied' ? '已拒绝' : perm === 'unsupported' ? '当前环境不支持' : '未开启'}
            。开启后打开应用期间到点自动推送通知并镜像至手表。
          </p>
          <div className={s.guideBtns}>
            {perm !== 'granted' && (
              <Button variant="secondary" size="sm" onClick={() => void handleEnableNotification()}>
                开启通知权限
              </Button>
            )}
            <Button variant="secondary" size="sm" onClick={() => void handleTest()}>
              发送测试提醒到手表
            </Button>
          </div>
        </div>

        {/* 4 大主流手表设置速查 */}
        <div className={s.brandList}>
          <span className={s.fieldLbl}>主流手表镜像速查</span>
          {WATCH_GUIDES.map((g) => (
            <div key={g.brand} className={s.brandRow}>
              <strong>{g.brand}</strong>
              <span>{g.tip}</span>
            </div>
          ))}
        </div>
      </div>
    </Sheet>
  );
}
