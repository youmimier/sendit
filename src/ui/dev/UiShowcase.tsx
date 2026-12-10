// V5 设计规范手册 /dev/ui（路由见 src/routes.tsx，懒加载、不进底部导航）。
// 展示全部语义 token、字体规则、表面层级、§2.5 全套组件及高光时刻装饰边界。
import { useState } from 'react';
import type { ClimbResult } from '@/types';
import { useImmersive } from '@/layout/AppShell';
import Button from '../Button';
import Card from '../Card';
import Chip from '../Chip';
import ConfirmDialog from '../ConfirmDialog';
import Disclosure from '../Disclosure';
import EmptyState from '../EmptyState';
import GradeBadge from '../GradeBadge';
import HoldIcon, { HOLD_SHAPES } from '../HoldIcon';
import ListRow from '../ListRow';
import Marquee from '../Marquee';
import PageHeader from '../PageHeader';
import Scribble from '../Scribble';
import SectionHeader from '../SectionHeader';
import SegmentedControl from '../SegmentedControl';
import SegmentedResult from '../SegmentedResult';
import Sheet from '../Sheet';
import StatTile from '../StatTile';
import Stepper from '../Stepper';
import Sticker from '../Sticker';
import Tape from '../Tape';
import TornEdge from '../TornEdge';
import { useToast } from '../Toast';
import s from './UiShowcase.module.css';

const SURFACE_TOKENS = [
  { name: '--surface-0', role: '页面底', cls: 'swSurface0' },
  { name: '--surface-1', role: '普通卡 / 列表行', cls: 'swSurface1' },
  { name: '--surface-2', role: 'Sheet / 弹层 / 按下态', cls: 'swSurface2' },
  { name: '--surface-sunken', role: '输入槽 / 分段底', cls: 'swSunken' },
  { name: '--surface-paper', role: '唯一焦点卡', cls: 'swPaper', onPaper: true },
] as const;

const SEMANTIC_TOKENS = [
  { name: '--accent', role: '主按钮 / 激活', cls: 'swAccent', darkText: true },
  { name: '--send', role: '完攀语义', cls: 'swSend', darkText: true },
  { name: '--flash', role: 'FLASH / 进行中', cls: 'swFlash', darkText: true },
  { name: '--flash-on-paper', role: '浅底橙字', cls: 'swFlashPaper' },
  { name: '--project', role: '未完成语义', cls: 'swProject', darkText: true },
  { name: '--data', role: '图表数据', cls: 'swData' },
  { name: '--danger', role: '危险操作', cls: 'swDanger', darkText: true },
  { name: '--line', role: '1px 分隔线', cls: 'swLine' },
  { name: '--line-strong', role: '输入框/Chip 边', cls: 'swLineStrong' },
] as const;

const GRADES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const CHIP_GRADES = ['全部', 'V0–V2', 'V3–V4', 'V5–V6', 'V7+'];

export default function UiShowcase() {
  const toast = useToast();
  const [seg, setSeg] = useState<'list' | 'calendar' | 'routes'>('list');
  const [chip, setChip] = useState('V5–V6');
  const [step, setStep] = useState(2);
  const [result, setResult] = useState<ClimbResult | null>('send');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [immersive, setImmersive] = useState(false);

  useImmersive(immersive);

  return (
    <div className={s.page}>
      <PageHeader
        kicker="V5 DESIGN SYSTEM · SPEC MANUAL"
        title="SEND IT. 规范手册"
        subtitle="日常页克制，高光时刻放开"
        action={
          <Button
            variant={immersive ? 'danger' : 'secondary'}
            size="md"
            onClick={() => setImmersive((v) => !v)}
          >
            {immersive ? '退出专注' : '试专注模式'}
          </Button>
        }
      />

      {/* 01 · 语义 Token */}
      <section className={s.section}>
        <SectionHeader title="01 · 语义 Token" meta="§2.1" />
        <p className={s.note}>
          页面与组件 CSS 只许引用语义层，禁止手写 hex / rgba() 或直接引用 --c-*。
        </p>

        <div className={s.subLabel}>表面层级（SURFACE）</div>
        <div className={s.swatchGrid}>
          {SURFACE_TOKENS.map((t) => (
            <div key={t.name} className={s.swatchCard}>
              <div className={`${s.swatchBox} ${s[t.cls]}`} />
              <div className={s.swatchMeta}>
                <code className={s.tokenName}>{t.name}</code>
                <span className={s.tokenRole}>{t.role}</span>
              </div>
            </div>
          ))}
        </div>

        <div className={s.subLabel}>强调与语义色（SEMANTIC）</div>
        <div className={s.swatchGrid}>
          {SEMANTIC_TOKENS.map((t) => (
            <div key={t.name} className={s.swatchCard}>
              <div className={`${s.swatchBox} ${s[t.cls]}`} />
              <div className={s.swatchMeta}>
                <code className={s.tokenName}>{t.name}</code>
                <span className={s.tokenRole}>{t.role}</span>
              </div>
            </div>
          ))}
        </div>

        <div className={s.subLabel}>文字对比度（AA ≥ 4.5:1）</div>
        <div className={s.contrastPair}>
          <div className={s.contrastDark}>
            <span className={s.t1Sample}>主文字 --text-1</span>
            <span className={s.t2Sample}>次级文字 --text-2（深底）</span>
          </div>
          <div className={s.contrastPaper}>
            <span className={s.tp1Sample}>主文字 --text-on-paper-1</span>
            <span className={s.tp2Sample}>次级文字 --text-on-paper-2</span>
            <span className={s.tFlashPaperSample}>浅底橙字 --flash-on-paper</span>
          </div>
        </div>
      </section>

      {/* 02 · 字体规则 */}
      <section className={s.section}>
        <SectionHeader title="02 · 字体规则" meta="§2.2" />
        <Card variant="raised" pad="md" className={s.stack}>
          <div className={s.typeRow}>
            <span className={s.typeTag}>Anton · 数字 / 英文大标题</span>
            <span className={s.typeAnton}>V7 · 42 SENDS</span>
          </div>
          <div className={s.typeRow}>
            <span className={s.typeTag}>ZCOOL 黄油体 · 中文标题（只能 400）</span>
            <span className={s.typeZcool}>本月攀岩数据总览</span>
          </div>
          <div className={s.typeRow}>
            <span className={s.typeTag}>Space Mono · kicker / 日期 / 标签</span>
            <span className={s.typeMono}>2026-12-10 · 14 SESSIONS</span>
          </div>
          <div className={s.typeRow}>
            <span className={s.typeTag}>Noto Sans SC · 正文 / 按钮 / 列表</span>
            <span className={s.typeBody}>
              手皮磨破之前再来一把，今天一定能拿下这条蓝色动态线。
            </span>
          </div>
          <div className={s.typeRow}>
            <span className={s.typeTag}>Permanent Marker · 只用在高光时刻</span>
            <span className={s.typeHand}>FIRST V6 FLASH!</span>
          </div>
        </Card>
      </section>

      {/* 03 · 表面层级 */}
      <section className={s.section}>
        <SectionHeader title="03 · 表面层级" meta="§2.3 · 仅此三种" />
        <div className={s.stack}>
          <Card variant="raised" pad="md">
            <SectionHeader title="普通卡 · Card variant='raised'" meta="--surface-1" />
            <p className={s.cardCopy}>
              1px --line 描边，圆角 12px，无阴影。用于常规信息卡片、上次记录、列表容器。
            </p>
          </Card>

          <Card variant="paper" pad="md">
            <SectionHeader title="焦点卡 · Card variant='paper'" meta="每屏 ≤ 1 张" onPaper />
            <p className={s.paperCopy}>
              3px 黑描边 + --shadow-press。全屏视觉中心，只放这一屏最重要的指标或摘要。
            </p>
            <div className={s.tileRow}>
              <StatTile value={12} label="本月进馆" surface="plain" onPaper size="md" />
              <StatTile value={48} label="完攀条数" surface="plain" onPaper size="md" />
              <StatTile value="V6" label="最高完攀" tone="flash" surface="plain" onPaper size="md" />
            </div>
          </Card>

          <Card variant="raised" pad="md">
            <SectionHeader
              title="Sheet · --surface-2"
              meta="顶部圆角 20px"
              action={
                <Button variant="secondary" size="md" onClick={() => setSheetOpen(true)}>
                  打开示例
                </Button>
              }
            />
            <p className={s.cardCopy}>
              内容区限高并可滚动，底部操作栏始终可点（375×667 小屏下也不溢出）。
            </p>
          </Card>
        </div>
      </section>

      {/* 04 · 按钮 Button */}
      <section className={s.section}>
        <SectionHeader title="04 · 按钮 Button" meta="lg 56 / md 44" />
        <div className={s.stack}>
          <Button variant="primary" size="lg" full onClick={() => toast('主按钮触发成功', { tone: 'accent' })}>
            开始攀岩（primary · lg 56）
          </Button>
          <div className={s.btnGrid}>
            <Button variant="secondary" size="md" full onClick={() => toast('次级操作', { tone: 'neutral' })}>
              secondary · md
            </Button>
            <Button variant="ghost" size="md" full onClick={() => toast('幽灵按钮', { tone: 'neutral' })}>
              ghost · md
            </Button>
          </div>
          <div className={s.btnGrid}>
            <Button variant="danger" size="md" full onClick={() => setDialogOpen(true)}>
              danger · 确认弹窗
            </Button>
            <Button variant="primary" size="md" full disabled>
              disabled 禁用态
            </Button>
          </div>
        </div>
      </section>

      {/* 05 · 数据格 StatTile */}
      <section className={s.section}>
        <SectionHeader title="05 · 数据格 StatTile" meta="4 格指标" />
        <div className={s.tileGrid}>
          <StatTile value={36} label="总进馆" unit="次" />
          <StatTile value={142} label="完攀" tone="send" />
          <StatTile value={29} label="FLASH" tone="flash" />
          <StatTile value="V7" label="最高难度" tone="data" />
        </div>
      </section>

      {/* 06 · 列表行 ListRow */}
      <section className={s.section}>
        <SectionHeader title="06 · 列表行 ListRow" meta="≥ 56px" />
        <div className={s.stackSm}>
          <ListRow
            title="成就徽章"
            subtitle="记录你的里程碑"
            value="9 / 14"
            onClick={() => toast('点选：成就徽章')}
          />
          <ListRow
            title="备份与恢复"
            subtitle="上次备份：今天 14:20"
            value="本地 JSON"
            onClick={() => toast('点选：备份与恢复', { tone: 'neutral' })}
          />
          <Card variant="raised" pad="md">
            <ListRow
              surface="plain"
              title="岩馆 · 班夫抱石馆"
              subtitle="2026-12-08 · 12 条 · 完攀 9"
              value="V6"
              onClick={() => toast('分组列表行 1')}
            />
            <ListRow
              surface="plain"
              title="即将上线"
              subtitle="搭子 · 社区 · 岩馆 · 云同步"
              chevron={false}
              disabled
            />
          </Card>
        </div>
      </section>

      {/* 07 · 分段控件 & Chip */}
      <section className={s.section}>
        <SectionHeader title="07 · 分段与标签" meta="SegmentedControl / Chip" />
        <div className={s.stack}>
          <SegmentedControl
            label="示例分段切换"
            value={seg}
            onChange={setSeg}
            options={[
              { value: 'list', label: '记录' },
              { value: 'calendar', label: '换线日历', hint: '3' },
              { value: 'routes', label: '墙面' },
            ]}
          />
          <div className={s.chipRow}>
            {CHIP_GRADES.map((g) => (
              <Chip
                key={g}
                surface="dark"
                tone={g === 'V5–V6' ? 'flash' : 'accent'}
                selected={chip === g}
                onClick={() => setChip(g)}
              >
                {g}
              </Chip>
            ))}
          </div>
        </div>
      </section>

      {/* 08 · 折叠模块 Disclosure */}
      <section className={s.section}>
        <SectionHeader title="08 · 折叠模块 Disclosure" meta="默认收起" />
        <Disclosure title="长期成长与热力日历" summary="近 12 周 · 展开查看">
          <p className={s.cardCopy}>
            用于「数据」页收起次级模块，首屏聚焦核心指标，展开与收起平滑无跳动。
          </p>
        </Disclosure>
      </section>

      {/* 09 · 空状态 EmptyState */}
      <section className={s.section}>
        <SectionHeader title="09 · 空状态 EmptyState" meta="一句话 + 一个主按钮" />
        <EmptyState
          title="还没有攀岩记录"
          description="记下今天爬的第一条线，趋势和月报会自动长出来。"
          actionLabel="开始攀岩"
          onAction={() => toast('准备开爬！', { tone: 'accent' })}
          secondaryLabel="先看看演示数据"
          onSecondary={() => toast('可去设置页一键载入演示数据', { tone: 'neutral' })}
        />
      </section>

      {/* 10 · 反馈 Toast & 领域原语 */}
      <section className={s.section}>
        <SectionHeader title="10 · Toast 与记录原语" meta="GradeBadge / Stepper" />
        <div className={s.stack}>
          <div className={s.toastRow}>
            <Button variant="secondary" size="md" onClick={() => toast('完攀 V5 +1！', { tone: 'accent' })}>
              Accent Toast
            </Button>
            <Button variant="secondary" size="md" onClick={() => toast('FLASH！一遍过！', { tone: 'flash' })}>
              Flash Toast
            </Button>
            <Button variant="secondary" size="md" onClick={() => toast('已撤销上一条记录', { tone: 'neutral' })}>
              Neutral Toast
            </Button>
          </div>
          <div className={s.gradeRow}>
            {GRADES.map((g) => (
              <GradeBadge key={g} grade={g} size="md" />
            ))}
          </div>
          <Card variant="raised" pad="md" className={s.stack}>
            <SegmentedResult value={result} onChange={setResult} />
            <Stepper value={step} onChange={setStep} min={1} max={99} label="尝试次数" unit="次" />
          </Card>
        </div>
      </section>

      {/* 11 · 高光时刻专用装饰（§2.4） */}
      <section className={s.section}>
        <SectionHeader title="11 · 高光时刻装饰" meta="§2.4 · 日常页禁用" />
        <p className={s.note}>
          仅限完攀/FLASH 反馈、徽章解锁、收工小结、月报故事卡与海报使用；日常页一律禁用。
        </p>
        <div className={s.highlightStage}>
          <TornEdge edge="top" color="var(--surface-paper)" />
          <div className={s.highlightBody}>
            <Tape tone="neon" angle={-6} width={78} style={{ top: -12, left: 16 }} />
            <div className={s.stickerRow}>
              <Sticker tone="neon" rotate={-5}>SENT IT!</Sticker>
              <Sticker tone="orange" rotate={4}>FLASH</Sticker>
              <Sticker tone="black" rotate={-3} size="sm">NEW PR</Sticker>
            </div>
            <div className={s.scribbleDemo}>
              <span className={s.scribbleWord}>
                V6
                <Scribble kind="circle" />
              </span>
              <span className={s.handNote}>clean send!</span>
            </div>
            <div className={s.holdRow}>
              {HOLD_SHAPES.map((shape) => (
                <HoldIcon key={shape} shape={shape} size={32} />
              ))}
            </div>
          </div>
          <Marquee items={['SEND IT', 'FLASH', 'NEW PR', 'BOULDERING']} tone="black" speed={20} />
        </div>
      </section>

      {/* V5 Dark Sheet 示例 */}
      <Sheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        surface="dark"
        title="V5 标准 Sheet"
        subtitle="surface='dark' · --surface-2 · 顶部圆角 20px"
        footer={
          <>
            <Button variant="secondary" size="md" full onClick={() => setSheetOpen(false)}>
              取消
            </Button>
            <Button
              variant="primary"
              size="md"
              full
              onClick={() => {
                setSheetOpen(false);
                toast('Sheet 操作已确认', { tone: 'accent' });
              }}
            >
              确认保存
            </Button>
          </>
        }
      >
        <div className={s.stackSm}>
          <p className={s.cardCopy}>
            这是 V5 暗色 Sheet（--surface-2）。内容超出视口高度时在 body 区域内部滚动，底部按钮栏固定可见。
          </p>
          <ListRow title="难度" value="V5" surface="card" />
          <ListRow title="结果" value="FLASH" surface="card" />
          <ListRow title="尝试次数" value="1 次" surface="card" />
        </div>
      </Sheet>

      <ConfirmDialog
        open={dialogOpen}
        danger
        title="确认删除演示项？"
        message="这只是规范手册里的二次确认演示，不会动你的真实数据。"
        confirmText="确认"
        cancelText="取消"
        onCancel={() => setDialogOpen(false)}
        onConfirm={() => {
          setDialogOpen(false);
          toast('演示确认完成', { tone: 'flash' });
        }}
      />
    </div>
  );
}
