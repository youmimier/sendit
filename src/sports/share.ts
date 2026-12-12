import { loadCommunityState, saveCommunityState } from '@/lib/community';
import { getSportPlugin } from './registry';
import type { SportActivity } from './types';

/** 一键将任意非攀岩运动战绩发布到「岩猴搭子社区」动态流 */
export function publishActivityToCommunity(activity: SportActivity): { ok: boolean; caption: string } {
  const plugin = getSportPlugin(activity.sport);
  const summary = plugin.formatShareText(activity as never);
  const caption = activity.note?.trim()
    ? `${summary} — ${activity.note.trim()}`
    : summary;

  const prev = loadCommunityState();
  const nextPost = {
    id: `ms_${activity.id}_${Date.now().toString(36)}`,
    gym: activity.location || `${plugin.name}打卡`,
    caption: caption.slice(0, 140),
    tags: [plugin.name, activity.watch ? '手表同步' : '多运动打卡'].slice(0, 3),
    createdAt: Date.now(),
    bestGrade: null,
    sends: 0,
    flashes: 0,
  };

  const ok = saveCommunityState({
    ...prev,
    userPosts: [nextPost, ...prev.userPosts].slice(0, 40),
  });
  return { ok, caption };
}
