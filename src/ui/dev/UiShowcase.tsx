// 临时验收页:开发态访问 /?ui(路由表冻结,W1 不改 routes.tsx;主控可加 /dev/ui 指向本组件)。
// 不进正式导航。内容按"品牌手册"组织:色彩 / 字体 / 原语规格。
import { useState } from 'react';
import type { ClimbResult } from '@/types';
import Button from '../Button';
import Card from '../Card';
import Chip from '../Chip';
import ConfirmDialog from '../ConfirmDialog';
import GradeBadge from '../GradeBadge';
import HoldIcon, { HOLD_SHAPES } from '../HoldIcon';
import Marquee from '../Marquee';
import NumberStat from '../NumberStat';
import Scribble from '../Scribble';
import SegmentedResult from '../SegmentedResult';
import Sheet from '../Sheet';
import Stepper from '../Stepper';
import Sticker from '../Sticker';
import Tape from '../Tape';
import TornEdge from '../TornEdge';
import { useToast } from '../Toast';
import s from './UiShowcase.module.css';

const GRADES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

const COLORS = [
  { name: 'BLACK', hex: '#0B0B0B', note: '主底 / 描边' },
  { name: 'PAPER', hex: '#F2EEE3', note: '撕纸 / 浅底' },
  { name: 'NEON', hex: '#C6FF00', note: '主强调 / 完攀' },
  { name: 'ORANGE', hex: '#FF5A1F', note: 'FLASH / 警示' },
  { name: 'BLUE', hex: '#2B4BFF', note: '数据 / 冷对比' },
];

export default function UiShowcase() {
  const [chip, setChip] = useState(5);
  const [step, setStep] = useState(2);
  const [result, setResult] = useState<ClimbResult | null>('send');
  const [sheet, setSheet] = useState(false);
  const [dialog, setDialog] = useState(false);
  const toast = useToast();

  return (
    <div className={s.page}>
      {/* ---------- 封面 ---------- */}
      <header className={s.cover}>
        <div className={s.coverDots} aria-hidden="true" />
        <div className={s.coverTop}>
          <span className={s.coverKicker}>BRAND MANUAL</span>
          <Sticker tone="orange" rotate={7} size="sm">W1 · V1</Sticker>
        </div>
        <h1 className={s.coverTitle}>
          SEND
          <span className={s.coverTitleAlt}>IT.</span>
        </h1>
        <div className={s.coverMeta}>
          <span className={s.coverCn}>岩记 · 设计系统</span>
          <span className={s.coverVersion}>16 原语</span>
        </div>
        <p className={s.coverNote}>
          复古运动 × 街头贴纸。硬描边、硬阴影、撞色块;不用渐变,不做 SaaS 卡片。
        </p>
        <div className={s.coverSwatches} aria-hidden="true">
          {COLORS.map((c) => (
            <span key={c.hex} style={{ background: c.hex, borderColor: c.hex === '#0B0B0B' ? '#F2EEE3' : undefined }} />
          ))}
        </div>
      </header>

      {/* ---------- 01 色彩 ---------- */}
      <Section n="01" title="COLOR" cn="色彩 · 撞色成块" spec="5 色 + 纸白;每屏最多 3 种强调色同屏">
        <div className={s.swatchGrid}>
          {COLORS.map((c) => (
            <div key={c.hex} className={s.swatch}>
              <span className={s.swatchChip} style={{ background: c.hex }} />
              <span className={s.swatchName}>{c.name}</span>
              <span className={s.swatchHex}>{c.hex}</span>
              <span className={s.swatchNote}>{c.note}</span>
            </div>
          ))}
        </div>
      </Section>

      {/* ---------- 02 字体 ---------- */}
      <Section n="02" title="TYPE" cn="字体 · 层级" spec="Anton · ZCOOL 庆科黄油 · Space Mono · Noto Sans SC">
        <div className={s.typeList}>
          <TypeRow font="var(--f-display)" size={42} name="ANTON · 展示 / 超大数字" sample="SEND IT" />
          <TypeRow font="var(--f-cn-display)" size={32} name="ZCOOL 庆科黄油 · 中文标题" sample="岩记战绩本" />
          <TypeRow font="var(--f-mono)" size={15} name="SPACE MONO · 标签 / 数据" sample="V5 · 68% · 12.03" />
          <TypeRow font="var(--f-body)" size={14} name="NOTO SANS SC · 正文" sample="记下每一条线,月底长成战报。" />
        </div>
      </Section>

      {/* ---------- 03 Button ---------- */}
      <Section n="03" title="BUTTON" cn="按钮" spec="variant: neon/orange/blue/black/ghost · size: lg/md · shadow · full">
        <div className={s.row}>
          <Button variant="neon" shadow="blue">开始攀岩</Button>
          <Button variant="orange">载入演示</Button>
          <Button variant="blue" shadow="neon">导出 JSON</Button>
        </div>
        <div className={s.row}>
          <Button variant="black" shadow="neon">黑色</Button>
          <Button variant="ghost">幽灵</Button>
          <Button variant="neon" disabled>禁用</Button>
        </div>
        <Button variant="neon" size="lg" full shadow="blue" trailing={<span aria-hidden>→</span>}>
          继续攀岩 · 已记 6 条
        </Button>
        <Button variant="orange" full leading={<span aria-hidden>★</span>} shadow="paper">
          记一条新的
        </Button>
      </Section>

      {/* ---------- 04 Chip ---------- */}
      <Section n="04" title="CHIP" cn="难度 / 标签选择" spec="selected · tone: neon/orange/blue/paper · size: sm/md">
        <div className={s.wrapRow}>
          {GRADES.map((g) => (
            <Chip key={g} selected={chip === g} onClick={() => setChip(g)} tone={g > 6 ? 'orange' : 'neon'}>
              V{g}
            </Chip>
          ))}
        </div>
        <div className={s.wrapRow}>
          <Chip selected tone="blue">蓝色选中</Chip>
          <Chip size="sm">小号</Chip>
          <Chip size="sm" selected tone="orange">FLASH</Chip>
        </div>
      </Section>

      {/* ---------- 05 Sticker / Tape ---------- */}
      <Section n="05" title="STICKER / TAPE" cn="贴纸与胶带" spec="tone · rotate · size · slam;Tape: angle · width · tone">
        <div className={s.stickerRow}>
          <Sticker>STICK IT!</Sticker>
          <Sticker tone="orange" rotate={6}>FLASH</Sticker>
          <Sticker tone="blue" rotate={-10}>NEW</Sticker>
          <Sticker tone="paper" rotate={3}>HOT</Sticker>
          <Sticker tone="black" rotate={-4} size="sm">V7+</Sticker>
          <Sticker tone="neon" size="lg" slam>SEND</Sticker>
        </div>
        <div className={s.tapeDemo}>
          <Tape angle={-8} width={112} style={{ top: -13, left: 24 }} />
          <Tape angle={9} width={96} tone="neon" style={{ top: -12, right: 18 }} />
          <p className={s.tapeText}>胶带斜贴 + 半透明纸感,别贴正。</p>
        </div>
      </Section>

      {/* ---------- 06 Card / TornEdge ---------- */}
      <Section n="06" title="CARD / TORN EDGE" cn="卡片与撕纸分隔" spec="tone: paper/black/neon · tape · rotate;TornEdge: edge · color · height">
        <Card tape="tl" rotate={-1}>
          <div className={s.cardHead}>
            <GradeBadge grade={6} />
            <strong className={s.cardTitle}>野猫岩舍 · 3月11日</strong>
          </div>
          <p className={s.cardBody}>12 条 · 9 完攀 · 2 FLASH</p>
        </Card>
        <Card tone="black" tape="tr" pad="sm">
          <p className={s.cardBody}>黑色卡片 · 荧光阴影</p>
        </Card>
        <div className={s.tornDemo}>
          <TornEdge edge="top" color="var(--c-paper)" />
          <div className={s.tornPaper}>
            <span className={s.tornLabel}>纸白撕纸区块</span>
          </div>
          <TornEdge edge="bottom" color="var(--c-paper)" />
        </div>
      </Section>

      {/* ---------- 07 Scribble ---------- */}
      <Section n="07" title="SCRIBBLE" cn="涂鸦强调" spec="kind: circle/underline/arrow/star/burst · color · weight">
        <div className={s.scribbleRow}>
          {(['circle', 'underline', 'star', 'arrow', 'burst'] as const).map((k) => (
            <div key={k} className={s.scribbleBox}>
              <span className={s.scribbleWord}>{k === 'underline' ? '完攀' : k === 'circle' ? '68%' : k === 'star' ? 'V6' : k === 'arrow' ? 'GO' : 'NEW'}</span>
              <Scribble kind={k} color={k === 'star' ? 'var(--c-neon)' : 'var(--c-orange)'} />
            </div>
          ))}
        </div>
      </Section>

      {/* ---------- 08 HoldIcon / GradeBadge ---------- */}
      <Section n="08" title="HOLD / GRADE" cn="岩点与难度徽章" spec="HoldIcon: shape ×6 · color · size;GradeBadge: grade · size: sm/md/lg">
        <div className={s.holdRow}>
          {HOLD_SHAPES.map((shape, i) => (
            <HoldIcon
              key={shape}
              shape={shape}
              size={48}
              color={['var(--c-neon)', 'var(--c-orange)', 'var(--c-blue)', 'var(--c-paper)', 'var(--c-grey)', 'var(--c-neon)'][i]}
              title={shape}
            />
          ))}
        </div>
        <div className={s.wrapRow}>
          {GRADES.filter((g) => g % 2 === 0).map((g) => <GradeBadge key={g} grade={g} />)}
          <GradeBadge grade={8} size="sm" />
          <GradeBadge grade={9} size="lg" />
        </div>
      </Section>

      {/* ---------- 09 Stepper / Segmented ---------- */}
      <Section n="09" title="INPUT" cn="尝试次数与结果三选一" spec="Stepper: value · onChange · min/max · unit;SegmentedResult: value · onChange">
        <div className={s.darkPanel}>
          <Stepper value={step} onChange={setStep} label="尝试次数" unit="次" />
          <SegmentedResult value={result} onChange={setResult} />
          <p className={s.mono}>value: {result ?? 'null'} · step: {step}</p>
        </div>
      </Section>

      {/* ---------- 10 NumberStat ---------- */}
      <Section n="10" title="NUMBER STAT" cn="展示数字" spec="value · label · tone · size · scribble">
        <div className={s.statGrid}>
          <NumberStat value={12} label="本月次数" suffix="次" tone="neon" scribble="underline" />
          <NumberStat value="68%" label="完攀率" tone="orange" scribble="circle" />
          <NumberStat value="V6" label="最高完攀" tone="paper" />
          <NumberStat value={3} label="FLASH" tone="blue" size="md" />
        </div>
      </Section>

      {/* ---------- 11 Marquee ---------- */}
      <Section n="11" title="MARQUEE" cn="跑马灯" spec="items · speed · tone · rotate · reverse">
        <Marquee items={['SEND IT', '岩记', '抓到就上', 'STICK IT!']} tone="neon" rotate={-2} />
        <Marquee items={['FLASH', '今晚再磨一条', '别怂']} tone="orange" rotate={1} speed={14} reverse />
      </Section>

      {/* ---------- 12 弹层 ---------- */}
      <Section n="12" title="OVERLAY" cn="弹层与反馈" spec="Sheet: open · onClose · title;Toast: useToast();ConfirmDialog: danger · onConfirm">
        <div className={s.row}>
          <Button variant="blue" onClick={() => setSheet(true)}>打开 Sheet</Button>
          <Button variant="orange" onClick={() => setDialog(true)}>确认弹窗</Button>
        </div>
        <Button variant="neon" full onClick={() => toast('已导出 sendit-2026-03.json')}>
          发一条 Toast
        </Button>
        <Button variant="black" full onClick={() => toast('数据已清空', { tone: 'orange' })}>
          橙色 Toast
        </Button>
      </Section>

      <footer className={s.foot}>
        <p className={s.footLine}>SEND IT. 岩记 · W1 DESIGN SYSTEM</p>
        <p className={s.footNote}>开发态预览:?ui · 原语出口 @/ui</p>
      </footer>

      <Sheet
        open={sheet}
        onClose={() => setSheet(false)}
        title="选择线路难度"
        subtitle="SHEET · 底部弹层"
        footer={<Button variant="neon" full onClick={() => setSheet(false)}>就这条</Button>}
      >
        <div className={s.wrapRow}>
          {GRADES.slice(0, 9).map((g) => <Chip key={g} size="sm">{`V${g}`}</Chip>)}
        </div>
      </Sheet>

      <ConfirmDialog
        open={dialog}
        danger
        title="清空所有数据?"
        message="28 次攀岩、213 条线路会从这台设备上消失,且无法恢复。"
        confirmText="清空"
        onCancel={() => setDialog(false)}
        onConfirm={() => { setDialog(false); toast('已清空', { tone: 'orange' }); }}
      />
    </div>
  );
}

function Section({ n, title, cn, spec, children }: { n: string; title: string; cn: string; spec: string; children: React.ReactNode }) {
  return (
    <section className={s.section}>
      <div className={s.secHead}>
        <span className={s.secNum}>{n}</span>
        <h2 className={s.secTitle}>{title}</h2>
        <span className={s.secCn}>{cn}</span>
      </div>
      <p className={s.spec}>{spec}</p>
      <div className={s.secBody}>{children}</div>
    </section>
  );
}

function TypeRow({ font, size, name, sample }: { font: string; size: number; name: string; sample: string }) {
  return (
    <div className={s.typeRow}>
      <span className={s.typeSample} style={{ fontFamily: font, fontSize: size }}>{sample}</span>
      <span className={s.typeName}>{name}</span>
    </div>
  );
}
