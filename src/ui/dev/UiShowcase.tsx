// 临时验收页:开发态访问 /?ui(或在后期由主控加 /dev/ui 路由)。不进正式导航。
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

export default function UiShowcase() {
  const [chip, setChip] = useState(5);
  const [step, setStep] = useState(2);
  const [result, setResult] = useState<ClimbResult | null>('send');
  const [sheet, setSheet] = useState(false);
  const [dialog, setDialog] = useState(false);
  const toast = useToast();

  return (
    <div className={s.page}>
      <header className={s.head}>
        <h1 className={s.h1}>UI KIT</h1>
        <Sticker tone="orange" rotate={7} size="sm">W1 · v1</Sticker>
        <p className={s.note}>设计系统原语验收页 · 375px 宽度不溢出</p>
      </header>

      <Section n="01" title="Button">
        <div className={s.row}>
          <Button variant="neon">开始攀岩</Button>
          <Button variant="orange">载入演示</Button>
          <Button variant="blue">导出 JSON</Button>
        </div>
        <div className={s.row}>
          <Button variant="black">黑色</Button>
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

      <Section n="02" title="Chip">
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

      <Section n="03" title="Sticker / Tape">
        <div className={s.stickerRow}>
          <Sticker>STICK IT!</Sticker>
          <Sticker tone="orange" rotate={6}>FLASH</Sticker>
          <Sticker tone="blue" rotate={-10}>NEW</Sticker>
          <Sticker tone="paper" rotate={3}>🔥</Sticker>
          <Sticker tone="black" rotate={-4} size="sm">V7+</Sticker>
          <Sticker tone="neon" size="lg" slam>SEND</Sticker>
        </div>
        <div className={s.tapeDemo}>
          <Tape angle={-8} width={112} style={{ top: -13, left: 24 }} />
          <Tape angle={9} width={96} tone="neon" style={{ top: -12, right: 18 }} />
          <p className={s.tapeText}>胶带可以斜贴在任意卡片角上</p>
        </div>
      </Section>

      <Section n="04" title="Card / TornEdge">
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

      <Section n="05" title="Scribble">
        <div className={s.scribbleRow}>
          {(['circle', 'underline', 'star', 'arrow', 'burst'] as const).map((k) => (
            <div key={k} className={s.scribbleBox}>
              <span className={s.scribbleWord}>{k === 'underline' ? '完攀' : k === 'circle' ? '68%' : k === 'star' ? 'V6' : k === 'arrow' ? 'GO' : 'NEW'}</span>
              <Scribble kind={k} color={k === 'star' ? 'var(--c-neon)' : 'var(--c-orange)'} />
            </div>
          ))}
        </div>
      </Section>

      <Section n="06" title="HoldIcon / GradeBadge">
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

      <Section n="07" title="Stepper / SegmentedResult">
        <div className={s.paperPanel}>
          <Stepper value={step} onChange={setStep} label="尝试次数" unit="次" />
          <SegmentedResult value={result} onChange={setResult} />
          <p className={s.mono}>value: {result ?? 'null'} · step: {step}</p>
        </div>
      </Section>

      <Section n="08" title="NumberStat">
        <div className={s.statGrid}>
          <NumberStat value={12} label="本月次数" suffix="次" tone="neon" scribble="underline" />
          <NumberStat value="68%" label="完攀率" tone="orange" scribble="circle" />
          <NumberStat value="V6" label="最高完攀" tone="paper" />
          <NumberStat value={3} label="FLASH" tone="blue" size="md" />
        </div>
      </Section>

      <Section n="09" title="Marquee">
        <Marquee items={['SEND IT', '岩记', '抓到就上', 'STICK IT!']} tone="neon" rotate={-2} />
        <Marquee items={['FLASH', '今晚再磨一条', '📣']} tone="orange" rotate={1} speed={14} reverse />
      </Section>

      <Section n="10" title="Sheet / Toast / ConfirmDialog">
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

function Section({ n, title, children }: { n: string; title: string; children: React.ReactNode }) {
  return (
    <section className={s.section}>
      <div className={s.secHead}>
        <span className={s.secNum}>{n}</span>
        <h2 className={s.secTitle}>{title}</h2>
      </div>
      <div className={s.secBody}>{children}</div>
    </section>
  );
}
