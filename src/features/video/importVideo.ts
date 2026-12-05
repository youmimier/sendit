import type { VideoClip } from '@/types';
import { newVideoId, useStore } from '@/store';
import { loadVideoMeta, saveVideoMeta } from '@/lib/videoMeta';
import { saveVideo, VideoStoreError } from '@/lib/videoStore';
import { dataUrlBytes } from './format';
import { probeVideo } from './probeVideo';

/** 超过这个体积先让用户确认 */
export const LARGE_VIDEO_BYTES = 200 * 1024 * 1024;

export interface ImportVideoInput {
  file: File;
  sessionId: string;
  climbId?: string;
}

export interface ImportVideoResult {
  clip: VideoClip;
  thumbBytes: number;
  /**
   * 元数据是否真的落进了 IndexedDB。契约 §10.5 之后元数据是异步落盘的,
   * false = 视频文件在、内存记录在,但重启后记录可能消失(文件会在下次进相册时被当孤儿清掉)。
   */
  metaDurable: boolean;
}

// 读回校验的等待梯度:写盘通常在几毫秒内完成,失败才走满
const VERIFY_DELAYS = [0, 80, 200, 400];

async function hasMeta(id: string): Promise<boolean> {
  const list = await loadVideoMeta();
  return !!list?.some((v) => v.id === id);
}

/** 元数据落盘校验:轮询读回,失败再手写一次补救 */
async function ensureMetaDurable(id: string): Promise<boolean> {
  for (const delay of VERIFY_DELAYS) {
    if (delay) await new Promise((r) => setTimeout(r, delay));
    if (await hasMeta(id)) return true;
  }
  // 补救:store 的订阅落盘可能刚失败,直接把当前内存里的整份列表再写一次
  try {
    await saveVideoMeta(useStore.getState().videos);
  } catch {
    return false;
  }
  return hasMeta(id);
}

/** 把存储层错误翻成人话 */
export function videoErrorMessage(err: unknown): string {
  if (err instanceof VideoStoreError) {
    switch (err.code) {
      case 'quota':
        return '手机存储空间不够了,先删几个视频或腾点空间';
      case 'unsupported':
        return '这个浏览器不支持本地视频存储,换 Chrome / Safari 试试';
      case 'blocked':
        return '浏览器不让存视频(可能是无痕模式),换成普通窗口试试';
      default:
        return '视频写入失败,再试一次';
    }
  }
  return '视频写入失败,再试一次';
}

/**
 * 导入一条视频:取 id → 截封面/读时长 → 写文件 → 写元数据。
 * saveVideo 保证"文件写成功才写元数据,元数据失败回滚删文件"。
 */
export async function importVideo({ file, sessionId, climbId }: ImportVideoInput): Promise<ImportVideoResult> {
  const id = newVideoId();
  const probe = await probeVideo(file);
  const meta: Omit<VideoClip, 'createdAt'> = {
    id,
    sessionId,
    climbId: climbId || undefined,
    sizeBytes: file.size,
    mime: file.type || 'video/mp4',
    durationSec: probe.durationSec,
    thumbDataUrl: probe.thumbDataUrl,
  };

  await saveVideo(id, file, () => {
    useStore.getState().addVideo(meta);
  });

  const saved = useStore.getState().videos.find((v) => v.id === id);
  if (!saved) throw new VideoStoreError('io', '视频已写入,但记录没保存成功');
  const metaDurable = await ensureMetaDurable(id);
  return {
    clip: saved,
    thumbBytes: probe.thumbDataUrl ? dataUrlBytes(probe.thumbDataUrl) : 0,
    metaDurable,
  };
}
