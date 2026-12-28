import React, { useEffect, useRef, useState } from 'react';
import { ONBOARDING_STATUS_META, ONBOARDING_STATUS_ORDER, type OnboardingStatus } from '../shared/onboardingSchema';

const STAGE_SHORT_LABELS: Record<OnboardingStatus, string> = {
  link_gerado: 'Link gerado',
  aguardando_preenchimento: 'Aguard. início',
  em_preenchimento: 'Preenchendo',
  enviado_pelo_cliente: 'Enviado',
  em_analise_interna: 'Em análise',
  aguardando_complementacao: 'Pendência',
  aprovado: 'Aprovado',
  concluido: 'Concluído',
  cancelado: 'Cancelado',
};

function useContainerWidth(ref: React.RefObject<HTMLDivElement | null>): number {
  const [width, setWidth] = useState(640);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const update = () => {
      const next = el.clientWidth;
      if (next > 0) setWidth(next);
    };
    update();

    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', update);
      return () => window.removeEventListener('resize', update);
    }

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentRect.width > 0) {
          setWidth(Math.round(entry.contentRect.width));
        }
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);

  return width;
}

export function DashboardCharts({
  statusCounts,
  totalCount,
  waitingClientCount,
  inReviewCount,
  finishedCount,
  statusFilter,
  onSelectFilter,
}: {
  statusCounts: Record<OnboardingStatus, number>;
  totalCount: number;
  waitingClientCount: number;
  inReviewCount: number;
  finishedCount: number;
  statusFilter: string;
  onSelectFilter: (nextFilter: string) => void;
}) {
  const barBoxRef = useRef<HTMLDivElement>(null);
  const donutBoxRef = useRef<HTMLDivElement>(null);

  const barWidth = useContainerWidth(barBoxRef);
  const donutWidth = useContainerWidth(donutBoxRef);

  const barStages = ONBOARDING_STATUS_ORDER.filter((st) => st !== 'cancelado');
  const maxStageCount = Math.max(1, ...barStages.map((st) => statusCounts[st] || 0));
  const useHorizontalBars = barWidth < 500;
  const useCompactLabels = barWidth >= 500 && barWidth < 680;

  const donutSegments = [
    {
      key: 'group_waiting_client',
      label: 'Aguardando cliente',
      count: waitingClientCount,
      color: '#51449B',
      filter: 'group_waiting_client',
    },
    {
      key: 'group_in_review',
      label: 'Análise e triagem',
      count: inReviewCount,
      color: '#4F6FA8',
      filter: 'group_in_review',
    },
    {
      key: 'group_finished',
      label: 'Aprovados e concluídos',
      count: finishedCount,
      color: '#1E8A63',
      filter: 'group_finished',
    },
    {
      key: 'cancelado',
      label: 'Cancelados',
      count: statusCounts.cancelado || 0,
      color: '#C4821A',
      filter: 'cancelado',
    },
  ];

  const donutTotal = donutSegments.reduce((acc, s) => acc + s.count, 0);
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  let cumulativeOffset = 0;
  const stackDonut = donutWidth < 390;

  return (
    <section className="grid grid-cols-1 xl:grid-cols-12 gap-3.5">
      {/* Stage Distribution */}
      <div
        ref={barBoxRef}
        className="xl:col-span-7 ic-surface p-5 flex flex-col justify-between gap-4 min-w-0"
      >
        <div className="flex items-baseline justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-[13px] font-semibold text-[#111318] dark:text-[#F2F3F7]">
              Distribuição por etapa
            </h2>
            <p className="text-[11px] text-[#878D9E] dark:text-[#6E768A] mt-0.5">
              Clique em uma barra para filtrar a listagem
            </p>
          </div>
          <span className="text-[11px] font-mono font-medium text-[#5F6575] dark:text-[#9BA2B4] tabular-nums shrink-0">
            {totalCount} total
          </span>
        </div>

        {useHorizontalBars ? (
          <div className="space-y-2 pt-1">
            {barStages.map((st) => {
              const count = statusCounts[st] || 0;
              const widthPct = totalCount > 0 && count > 0 ? Math.max(5, Math.round((count / maxStageCount) * 100)) : 0;
              const isSelected = statusFilter === st;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => onSelectFilter(isSelected ? 'all' : st)}
                  title={`${ONBOARDING_STATUS_META[st].label}: ${count}`}
                  className={`w-full text-left px-2 py-1 rounded-[6px] transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#F3F1FA] dark:bg-[#221E3D]'
                      : 'hover:bg-[#FAFAFC] dark:hover:bg-[#171B26]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs mb-1">
                    <span className={`truncate ${isSelected ? 'font-medium text-[#51449B] dark:text-[#BFB5F2]' : 'text-[#2A2F3A] dark:text-[#D5DAE6]'}`}>
                      {STAGE_SHORT_LABELS[st]}
                    </span>
                    <span className="font-mono text-[11px] text-[#5F6575] dark:text-[#9BA2B4] tabular-nums shrink-0">
                      {count}
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-[3px] bg-[#EFEFF3] dark:bg-[#1C212E] overflow-hidden">
                    <div
                      style={{ width: `${widthPct}%` }}
                      className={`h-full rounded-[3px] transition-all duration-200 ${
                        isSelected
                          ? 'bg-[#51449B] dark:bg-[#8F82E2]'
                          : count > 0
                            ? 'bg-[#51449B]/80 dark:bg-[#7A6DC8]'
                            : 'bg-transparent'
                      }`}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="pt-1">
            <div className="relative h-40 flex flex-col justify-end">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-2 bottom-0 flex flex-col justify-between"
              >
                {[maxStageCount, Math.ceil(maxStageCount / 2), 0].map((tick, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <span className="w-5 text-right text-[10px] font-mono text-[#878D9E] dark:text-[#6E768A] tabular-nums shrink-0">
                      {tick}
                    </span>
                    <div className="flex-1 border-b border-[#EFEFF3] dark:border-[#1E2330]" />
                  </div>
                ))}
              </div>

              <div className="relative z-10 pl-7 pr-1 h-full grid grid-cols-8 gap-2 items-end">
                {barStages.map((st) => {
                  const count = statusCounts[st] || 0;
                  const barHeightPct =
                    totalCount > 0 && count > 0 ? Math.max(8, Math.round((count / maxStageCount) * 100)) : 3;
                  const isSelected = statusFilter === st;

                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => onSelectFilter(isSelected ? 'all' : st)}
                      title={`${ONBOARDING_STATUS_META[st].label}: ${count}`}
                      className="group h-full flex flex-col items-center justify-end gap-1 cursor-pointer focus-visible:outline-none"
                    >
                      <span
                        className={`text-[10.5px] font-mono tabular-nums transition-colors ${
                          isSelected
                            ? 'text-[#51449B] dark:text-[#BFB5F2] font-semibold'
                            : count > 0
                              ? 'text-[#2A2F3A] dark:text-[#D5DAE6] font-medium'
                              : 'text-[#A0A5B5] dark:text-[#586073]'
                        }`}
                      >
                        {count}
                      </span>
                      <div className="w-full max-w-[26px] h-[112px] flex items-end justify-center">
                        <span
                          style={{ height: `${barHeightPct}%` }}
                          className={`w-full rounded-t-[4px] transition-colors duration-150 ${
                            isSelected
                              ? 'bg-[#51449B] dark:bg-[#9C8EEB]'
                              : count > 0
                                ? 'bg-[#51449B]/80 dark:bg-[#7A6DC8] group-hover:bg-[#51449B] dark:group-hover:bg-[#9C8EEB]'
                                : 'bg-[#ECECF2] dark:bg-[#1E2330]'
                          }`}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pl-7 pr-1 pt-2 grid grid-cols-8 gap-1 text-center">
              {barStages.map((st) => {
                const isSelected = statusFilter === st;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => onSelectFilter(isSelected ? 'all' : st)}
                    title={ONBOARDING_STATUS_META[st].label}
                    className={`text-[10.5px] leading-tight cursor-pointer transition-colors px-0.5 ${
                      useCompactLabels ? 'break-words' : 'truncate'
                    } ${
                      isSelected
                        ? 'text-[#51449B] dark:text-[#BFB5F2] font-medium'
                        : 'text-[#5F6575] dark:text-[#8E95A8] hover:text-[#111318] dark:hover:text-[#F2F3F7]'
                    }`}
                  >
                    {STAGE_SHORT_LABELS[st]}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Composition Donut */}
      <div
        ref={donutBoxRef}
        className="xl:col-span-5 ic-surface p-5 flex flex-col justify-between gap-4 min-w-0"
      >
        <div className="flex items-baseline justify-between gap-2">
          <div>
            <h2 className="font-display text-[13px] font-semibold text-[#111318] dark:text-[#F2F3F7]">
              Composição por status
            </h2>
            <p className="text-[11px] text-[#878D9E] dark:text-[#6E768A] mt-0.5">
              Proporção atual da fila
            </p>
          </div>
          {statusFilter !== 'all' && (
            <button
              type="button"
              onClick={() => onSelectFilter('all')}
              className="text-[11px] font-medium text-[#51449B] dark:text-[#A99DEB] hover:underline cursor-pointer shrink-0"
            >
              Limpar
            </button>
          )}
        </div>

        <div className={`flex items-center gap-5 ${stackDonut ? 'flex-col' : 'flex-row'}`}>
          <div className="relative w-[132px] h-[132px] shrink-0">
            <svg viewBox="0 0 156 156" className="w-full h-full -rotate-90" aria-hidden="true">
              <circle
                cx="78"
                cy="78"
                r={radius}
                fill="transparent"
                stroke="currentColor"
                strokeWidth="12"
                className="text-[#EFEFF3] dark:text-[#1D2230]"
              />
              {donutTotal > 0 &&
                donutSegments.map((seg) => {
                  if (seg.count === 0) return null;
                  const dash = (seg.count / donutTotal) * circumference;
                  const offset = cumulativeOffset;
                  cumulativeOffset += dash;
                  const isActive = statusFilter === seg.filter;
                  return (
                    <circle
                      key={seg.key}
                      cx="78"
                      cy="78"
                      r={radius}
                      fill="transparent"
                      stroke={seg.color}
                      strokeWidth={isActive ? '15' : '12'}
                      strokeDasharray={`${dash} ${circumference - dash}`}
                      strokeDashoffset={-offset}
                      className="transition-all duration-200 cursor-pointer"
                      onClick={() => onSelectFilter(isActive ? 'all' : seg.filter)}
                    />
                  );
                })}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
              <span className="font-display text-xl font-semibold text-[#111318] dark:text-[#F2F3F7] tabular-nums leading-none">
                {totalCount}
              </span>
              <span className="text-[10.5px] text-[#878D9E] dark:text-[#6E768A] mt-1">
                registros
              </span>
            </div>
          </div>

          <div className="flex-1 w-full min-w-0 divide-y divide-[#EFEFF3] dark:divide-[#1B202C]">
            {donutSegments.map((seg) => {
              const pct = donutTotal > 0 ? Math.round((seg.count / donutTotal) * 100) : 0;
              const isActive = statusFilter === seg.filter;
              return (
                <button
                  key={seg.key}
                  type="button"
                  onClick={() => onSelectFilter(isActive ? 'all' : seg.filter)}
                  className={`w-full flex items-center justify-between gap-2.5 px-2 py-2 text-xs transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#F3F1FA] dark:bg-[#221E3D]'
                      : 'hover:bg-[#FAFAFC] dark:hover:bg-[#171B26]'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: seg.color }}
                      aria-hidden="true"
                    />
                    <span className={`truncate ${isActive ? 'font-medium text-[#51449B] dark:text-[#BFB5F2]' : 'text-[#2A2F3A] dark:text-[#D5DAE6]'}`}>
                      {seg.label}
                    </span>
                  </span>
                  <span className="flex items-center gap-2 shrink-0 font-mono tabular-nums text-[11px]">
                    <span className="text-[#878D9E] dark:text-[#6E768A]">{seg.count}</span>
                    <span className="font-medium text-[#111318] dark:text-[#F2F3F7] min-w-[30px] text-right">
                      {pct}%
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
