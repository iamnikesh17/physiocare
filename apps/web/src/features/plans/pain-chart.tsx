'use client';

import { useState } from 'react';
import { fmtDate } from '@/lib/format';
import type { SessionNote } from '@/lib/types';

const W = 640;
const H = 200;
const PAD = { top: 12, right: 16, bottom: 28, left: 32 };
const plotW = W - PAD.left - PAD.right;
const plotH = H - PAD.top - PAD.bottom;

/**
 * Pain score (0–10) per session note, in time order. Single series: no legend,
 * fixed 0–10 axis so plans are comparable, hover tooltip per session.
 * The notes list on the same page serves as the table view.
 */
export function PainChart({ notes }: { notes: SessionNote[] }) {
  const [hover, setHover] = useState<number | null>(null);
  if (notes.length < 2) {
    return <p className="text-sm text-slate-500">The trend appears once there are two or more session notes.</p>;
  }

  const x = (i: number) => PAD.left + (notes.length === 1 ? plotW / 2 : (i / (notes.length - 1)) * plotW);
  const y = (v: number) => PAD.top + plotH - (v / 10) * plotH;
  const path = notes.map((n, i) => `${i === 0 ? 'M' : 'L'}${x(i)},${y(n.painScore)}`).join(' ');
  const step = notes.length > 1 ? plotW / (notes.length - 1) : plotW;
  const first = notes[0].painScore;
  const last = notes[notes.length - 1].painScore;
  const active = hover !== null ? notes[hover] : null;

  return (
    <figure className="relative">
      <figcaption className="mb-2 text-sm text-slate-600">
        Pain went from <strong className="text-slate-900">{first}</strong> to{' '}
        <strong className="text-slate-900">{last}</strong> over {notes.length} sessions.
      </figcaption>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full"
        role="img"
        aria-label={`Pain score by session, from ${first} to ${last} out of 10`}
        onMouseLeave={() => setHover(null)}
      >
        {/* Recessive grid + y axis labels */}
        {[0, 5, 10].map((v) => (
          <g key={v}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(v)} y2={y(v)} stroke="#e2e8f0" strokeWidth={1} />
            <text x={PAD.left - 8} y={y(v)} dy="0.32em" textAnchor="end" className="fill-slate-500 text-[11px]">
              {v}
            </text>
          </g>
        ))}
        {/* First and last date only, to avoid crowded x labels */}
        {[0, notes.length - 1].map((i) => (
          <text
            key={i}
            x={x(i)}
            y={H - 8}
            textAnchor={i === 0 ? 'start' : 'end'}
            className="fill-slate-500 text-[11px]"
          >
            {fmtDate(notes[i].createdAt)}
          </text>
        ))}

        {hover !== null && (
          <line x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={PAD.top + plotH} stroke="#94a3b8" strokeWidth={1} />
        )}
        <path d={path} fill="none" stroke="#0f766e" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {notes.map((n, i) => (
          <circle
            key={n.id}
            cx={x(i)}
            cy={y(n.painScore)}
            r={hover === i ? 5.5 : 4}
            fill="#0f766e"
            stroke="#fff"
            strokeWidth={2}
          />
        ))}
        {/* Hit targets: full-height columns, much bigger than the markers */}
        {notes.map((n, i) => (
          <rect
            key={`hit-${n.id}`}
            x={x(i) - step / 2}
            y={PAD.top}
            width={step}
            height={plotH}
            fill="transparent"
            onMouseEnter={() => setHover(i)}
          />
        ))}
      </svg>
      {active && hover !== null && (
        <div
          className="pointer-events-none absolute top-8 rounded-md bg-white px-2.5 py-1.5 text-xs shadow-md ring-1 ring-slate-200"
          style={{
            left: `${(x(hover) / W) * 100}%`,
            transform: hover > notes.length / 2 ? 'translateX(calc(-100% - 8px))' : 'translateX(8px)',
          }}
        >
          <p className="font-medium text-slate-900">Pain {active.painScore}/10</p>
          <p className="text-slate-500">
            {fmtDate(active.createdAt)} · {active.createdBy.name}
          </p>
        </div>
      )}
    </figure>
  );
}
