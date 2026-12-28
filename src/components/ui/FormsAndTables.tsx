import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import { EmptyState, LoadingState } from './Surfaces';

export function FormField({
  label,
  required,
  hint,
  error,
  htmlFor,
  className = '',
  children,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  error?: string;
  htmlFor?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`space-y-1.5 ${className}`}>
      <label
        htmlFor={htmlFor}
        className="block text-xs font-medium text-[#29252D] dark:text-[#E5E0DB]"
      >
        {label}
        {required && (
          <span className="text-[#55449A] dark:text-[#B3A3EC] ml-0.5" aria-hidden="true">
            *
          </span>
        )}
      </label>
      {children}
      {error && (
        <p role="alert" className="text-[11px] font-medium text-[#9A2820] dark:text-[#EBA099]">
          {error}
        </p>
      )}
      {!error && hint && (
        <p className="text-[11px] font-normal text-[#77716B] dark:text-[#A69FA0] leading-snug">{hint}</p>
      )}
    </div>
  );
}

export function Select({
  id,
  value,
  onChange,
  options,
  ariaLabel,
  disabled,
  className = '',
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string; disabled?: boolean }>;
  ariaLabel?: string;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <select
      id={id}
      aria-label={ariaLabel}
      disabled={disabled}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`ic-input h-9 text-xs ${className}`}
    >
      {options.map((opt) => (
        <option key={opt.value} value={opt.value} disabled={opt.disabled}>
          {opt.label}
        </option>
      ))}
    </select>
  );
}

export function SearchInput({
  value,
  onChange,
  placeholder = 'Pesquisar...',
  ariaLabel = 'Pesquisar',
  className = '',
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
}) {
  return (
    <div className={`relative ${className}`}>
      <Search
        className="w-3.5 h-3.5 text-[#77716B] dark:text-[#A69FA0] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
        strokeWidth={1.75}
        aria-hidden="true"
      />
      <input
        type="text"
        aria-label={ariaLabel}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="ic-input h-9 pl-8.5 pr-8 text-xs"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Limpar pesquisa"
          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded text-[#77716B] hover:text-[#29252D] dark:hover:text-[#F3F0EA] cursor-pointer"
        >
          <X className="w-3.5 h-3.5" strokeWidth={1.75} />
        </button>
      )}
    </div>
  );
}

export function FilterBar({
  children,
  hasActiveFilters,
  onReset,
  summaryText,
}: {
  children: React.ReactNode;
  hasActiveFilters?: boolean;
  onReset?: () => void;
  summaryText?: string;
}) {
  return (
    <div className="px-4 py-3 border-b border-[#E5E0D6] dark:border-[#2D2736] bg-[#FCFBF8] dark:bg-[#1C1821] space-y-2.5">
      <div className="flex flex-col lg:flex-row lg:items-center gap-2.5">{children}</div>
      {(hasActiveFilters || summaryText) && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="text-[#77716B] dark:text-[#A69FA0] tabular-nums">
            {summaryText || ''}
          </span>
          {hasActiveFilters && onReset && (
            <button
              type="button"
              onClick={onReset}
              className="text-[11px] font-medium text-[#55449A] dark:text-[#B3A3EC] hover:underline cursor-pointer"
            >
              Limpar filtros
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export interface DataTableColumn<T> {
  key: string;
  header: string;
  align?: 'left' | 'right';
  widthClass?: string;
  sortValue?: (row: T) => string | number;
  render: (row: T) => React.ReactNode;
}

export function DataTable<T>({
  rows,
  columns,
  rowKey,
  loading = false,
  loadingLabel = 'Carregando registros...',
  emptyTitle = 'Nenhum registro encontrado',
  emptyDescription,
  emptyIcon,
  emptyAction,
  pageSize = 10,
  initialSortKey,
  initialSortDir = 'asc',
  onRowClick,
}: {
  rows: T[];
  columns: DataTableColumn<T>[];
  rowKey: (row: T) => string;
  loading?: boolean;
  loadingLabel?: string;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyIcon?: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  emptyAction?: React.ReactNode;
  pageSize?: number;
  initialSortKey?: string;
  initialSortDir?: 'asc' | 'desc';
  onRowClick?: (row: T) => void;
}) {
  const [sortKey, setSortKey] = useState<string | null>(initialSortKey ?? null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>(initialSortDir);
  const [page, setPage] = useState(1);

  const sortedRows = useMemo(() => {
    if (!sortKey) return rows;
    const col = columns.find((c) => c.key === sortKey);
    if (!col?.sortValue) return rows;
    const getter = col.sortValue;
    return [...rows].sort((a, b) => {
      const av = getter(a);
      const bv = getter(b);
      const cmp =
        typeof av === 'number' && typeof bv === 'number'
          ? av - bv
          : String(av).localeCompare(String(bv), 'pt-BR', { sensitivity: 'base' });
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [rows, columns, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sortedRows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageStart = (safePage - 1) * pageSize;
  const pagedRows = sortedRows.slice(pageStart, pageStart + pageSize);

  const handleSort = (key: string) => {
    setPage(1);
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  if (loading) {
    return <LoadingState rows={5} label={loadingLabel} />;
  }

  if (rows.length === 0) {
    return (
      <EmptyState
        icon={emptyIcon}
        title={emptyTitle}
        description={emptyDescription}
        action={emptyAction}
      />
    );
  }

  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse rounded-none text-xs">
          <thead>
            <tr className="border-b border-[#E5E0D6] dark:border-[#2D2736] bg-[#F0EDE5] dark:bg-[#18141D] text-[#77716B] dark:text-[#A69FA0]">
              {columns.map((col) => {
                const isSortable = Boolean(col.sortValue);
                const isActive = sortKey === col.key;
                return (
                  <th
                    key={col.key}
                    scope="col"
                    className={`py-2.5 px-4 font-medium text-[11px] tracking-[0.01em] whitespace-nowrap ${
                      col.align === 'right' ? 'text-right' : 'text-left'
                    } ${col.widthClass || ''}`}
                  >
                    {isSortable ? (
                      <button
                        type="button"
                        onClick={() => handleSort(col.key)}
                        className={`inline-flex items-center gap-1 hover:text-[#29252D] dark:hover:text-[#F3F0EA] transition-colors cursor-pointer font-medium ${
                          col.align === 'right' ? 'flex-row-reverse' : ''
                        }`}
                      >
                        <span>{col.header}</span>
                        {isActive ? (
                          sortDir === 'asc' ? (
                            <ArrowUp className="w-3 h-3 text-[#55449A] dark:text-[#B3A3EC]" strokeWidth={2} />
                          ) : (
                            <ArrowDown className="w-3 h-3 text-[#55449A] dark:text-[#B3A3EC]" strokeWidth={2} />
                          )
                        ) : (
                          <ArrowUpDown className="w-3 h-3 opacity-35" strokeWidth={1.75} />
                        )}
                      </button>
                    ) : (
                      col.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#ECE7DE] dark:divide-[#241F2C]">
            {pagedRows.map((row) => (
              <tr
                key={rowKey(row)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={`hover:bg-[#F7F5F0] dark:hover:bg-[#231E2A] transition-colors duration-100 ${
                  onRowClick ? 'cursor-pointer' : ''
                }`}
              >
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={`py-3 px-4 align-middle ${
                      col.align === 'right' ? 'text-right' : 'text-left'
                    } ${col.widthClass || ''}`}
                  >
                    {col.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {sortedRows.length > pageSize && (
        <div className="px-4 py-2.5 border-t border-[#E5E0D6] dark:border-[#2D2736] bg-[#F0EDE5] dark:bg-[#18141D] flex flex-wrap items-center justify-between gap-3 text-[11px]">
          <p className="text-[#77716B] dark:text-[#A69FA0] tabular-nums">
            {pageStart + 1}–{Math.min(pageStart + pageSize, sortedRows.length)} de {sortedRows.length}
          </p>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              aria-label="Página anterior"
              className="h-7 px-2.5 inline-flex items-center gap-1 rounded-[8px] border border-[#E5E0D6] dark:border-[#2D2736] bg-[#FCFBF8] dark:bg-[#1C1821] text-[#77716B] dark:text-[#A69FA0] hover:text-[#29252D] dark:hover:text-[#F3F0EA] hover:bg-[#ECE7DE] dark:hover:bg-[#231E2A] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer font-medium transition-colors"
            >
              <ChevronLeft className="w-3.5 h-3.5" strokeWidth={1.75} />
              Anterior
            </button>
            <span className="px-2 tabular-nums text-[#29252D] dark:text-[#F3F0EA] font-medium">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              aria-label="Próxima página"
              className="h-7 px-2.5 inline-flex items-center gap-1 rounded-[8px] border border-[#E5E0D6] dark:border-[#2D2736] bg-[#FCFBF8] dark:bg-[#1C1821] text-[#77716B] dark:text-[#A69FA0] hover:text-[#29252D] dark:hover:text-[#F3F0EA] hover:bg-[#ECE7DE] dark:hover:bg-[#231E2A] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer font-medium transition-colors"
            >
              Próxima
              <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
