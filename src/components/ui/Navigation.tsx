import React from 'react';
import { ChevronRight, LogOut, Menu, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react';
import { BrandLogo, ThemeToggle, type ThemeMode } from '../BrandLogo';
import { InitialsAvatar } from './Surfaces';

export interface BreadcrumbItem {
  label: string;
  onClick?: () => void;
}

export function Breadcrumbs({ items }: { items: BreadcrumbItem[] }) {
  return (
    <nav aria-label="Caminho de navegação" className="flex items-center gap-1.5 text-xs text-[#5C646C] dark:text-[#A4B5C7] min-w-0">
      {items.map((item, idx) => {
        const isLast = idx === items.length - 1;
        return (
          <React.Fragment key={`${item.label}-${idx}`}>
            {idx > 0 && <ChevronRight className="w-3 h-3 shrink-0 text-[#7E868C] dark:text-[#758AA1]" strokeWidth={1.75} aria-hidden="true" />}
            {item.onClick && !isLast ? (
              <button
                type="button"
                onClick={item.onClick}
                className="hover:text-[#17243B] dark:hover:text-[#FFFFFF] font-normal transition-colors truncate cursor-pointer"
              >
                {item.label}
              </button>
            ) : (
              <span
                className={`truncate ${
                  isLast ? 'font-medium text-[#17243B] dark:text-[#FFFFFF]' : 'font-normal'
                }`}
              >
                {item.label}
              </span>
            )}
          </React.Fragment>
        );
      })}
    </nav>
  );
}

export function PageHeader({
  breadcrumbs,
  title,
  description,
  actions,
}: {
  breadcrumbs?: BreadcrumbItem[];
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between pb-4 border-b border-[#D4DFDA] dark:border-[#273957]">
      <div className="space-y-1 min-w-0">
        {breadcrumbs && breadcrumbs.length > 0 && <Breadcrumbs items={breadcrumbs} />}
        <h1 className="font-display text-[20px] sm:text-[22px] font-semibold tracking-[-0.025em] text-[#17243B] dark:text-[#FFFFFF] text-balance leading-snug">
          {title}
        </h1>
        {description && (
          <p className="text-xs font-normal text-[#5C646C] dark:text-[#A4B5C7] max-w-2xl leading-relaxed">
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

export interface SidebarNavItem<T extends string = string> {
  id: T;
  group: string;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  badgeCount?: number;
}

export function Sidebar<T extends string>({
  items,
  activeId,
  collapsed,
  mobileOpen,
  onSelect,
  onToggleCollapse,
  onCloseMobile,
  onLogoClick,
  userSummary,
  onLogout,
}: {
  items: SidebarNavItem<T>[];
  groups?: string[];
  activeId: T;
  collapsed: boolean;
  mobileOpen: boolean;
  onSelect: (id: T) => void;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
  onLogoClick: () => void;
  userSummary: { name: string; email: string; roleLabel: string };
  onLogout: () => void;
}) {
  const renderNavBody = (isMobileDrawer: boolean) => {
    const isCompact = !isMobileDrawer && collapsed;
    return (
      <>
        <div
          className={`h-14 border-b border-white/[0.09] flex items-center shrink-0 ${
            isCompact ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          <BrandLogo
            size="md"
            showIcon={false}
            compact={isCompact}
            onDark
            title="Ir para o Dashboard do Onboard360"
            onClick={onLogoClick}
          />
          {isMobileDrawer ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Fechar menu"
              className="p-1.5 rounded-[8px] text-[#9BB0C7] hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" strokeWidth={1.65} />
            </button>
          ) : (
            !collapsed && (
              <button
                type="button"
                onClick={onToggleCollapse}
                aria-label="Recolher menu lateral"
                title="Recolher menu lateral"
                className="p-1.5 rounded-[8px] text-[#8FA5BD] hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
              >
                <PanelLeftClose className="w-3.5 h-3.5" strokeWidth={1.65} />
              </button>
            )
          )}
        </div>

        <nav aria-label="Navegação administrativa" className="flex-1 px-2.5 py-3 space-y-0.5 overflow-y-auto">
          {isCompact && (
            <div className="flex justify-center pb-1.5">
              <button
                type="button"
                onClick={onToggleCollapse}
                aria-label="Expandir menu lateral"
                title="Expandir menu lateral"
                className="p-1.5 rounded-[8px] text-[#9BB0C7] hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
              >
                <PanelLeftOpen className="w-3.5 h-3.5" strokeWidth={1.65} />
              </button>
            </div>
          )}

          {items.map((nav) => {
            const Icon = nav.icon;
            const active = activeId === nav.id;
            return (
              <button
                key={nav.id}
                type="button"
                onClick={() => {
                  onSelect(nav.id);
                  if (isMobileDrawer) onCloseMobile();
                }}
                title={isCompact ? nav.label : undefined}
                aria-label={nav.label}
                aria-current={active ? 'page' : undefined}
                className={`relative w-full h-9 flex items-center ${
                  isCompact ? 'justify-center px-2' : 'justify-between gap-2 px-3'
                } rounded-[8px] text-[12.5px] transition-colors duration-150 cursor-pointer ${
                  active
                    ? 'bg-[#00A88F]/20 text-[#FFFFFF] font-medium'
                    : 'font-normal text-[#AEC0D4] hover:bg-white/[0.06] hover:text-[#FFFFFF]'
                }`}
              >
                {active && !isCompact && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-2 bottom-2 w-[2.5px] rounded-full bg-[#00A88F]"
                  />
                )}
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={`w-3.5 h-3.5 shrink-0 ${
                      active ? 'text-[#23C9AF]' : 'text-[#8FA5BD]'
                    }`}
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  {!isCompact && <span className="truncate">{nav.label}</span>}
                </span>
                {!isCompact && typeof nav.badgeCount === 'number' && nav.badgeCount > 0 && (
                  <span
                    className={`font-mono text-[10px] font-medium tabular-nums shrink-0 px-2 py-0.5 rounded-full ${
                      active
                        ? 'bg-[#00A88F] text-white'
                        : 'bg-white/[0.09] text-[#C5D3E2]'
                    }`}
                  >
                    {nav.badgeCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/[0.09] space-y-2 shrink-0">
          {!isCompact ? (
            <div className="flex items-center gap-2.5 px-1 py-0.5">
              <InitialsAvatar name={userSummary.name} tone="sidebar" size="md" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-[#FFFFFF] truncate">{userSummary.name}</p>
                <p className="text-[11px] font-normal text-[#8FA5BD] truncate">{userSummary.roleLabel}</p>
              </div>
            </div>
          ) : (
            <div className="flex justify-center" title={`${userSummary.name} · ${userSummary.roleLabel}`}>
              <InitialsAvatar name={userSummary.name} tone="sidebar" size="md" />
            </div>
          )}
          <button
            type="button"
            onClick={onLogout}
            title={isCompact ? 'Sair da conta' : undefined}
            aria-label="Sair da conta"
            className="w-full h-8 inline-flex items-center justify-center gap-1.5 px-2.5 rounded-[8px] text-xs font-medium border border-white/[0.12] text-[#C5D3E2] hover:bg-white/[0.08] hover:text-white transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" strokeWidth={1.65} aria-hidden="true" />
            {!isCompact && <span>Sair</span>}
          </button>
        </div>
      </>
    );
  };

  return (
    <>
      <aside
        className={`hidden lg:flex flex-col border-r border-white/[0.08] bg-[#17243B] dark:bg-[#101A2C] transition-[width] duration-200 shrink-0 sticky top-0 h-screen ${
          collapsed ? 'w-[64px]' : 'w-[244px]'
        }`}
      >
        {renderNavBody(false)}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex" role="dialog" aria-modal="true" aria-label="Menu de navegação">
          <div className="fixed inset-0 bg-[#101A2C]/65" onClick={onCloseMobile} />
          <aside className="relative z-10 w-[252px] max-w-[85vw] h-full bg-[#17243B] dark:bg-[#101A2C] border-r border-white/[0.1] flex flex-col">
            {renderNavBody(true)}
          </aside>
        </div>
      )}
    </>
  );
}

export function Topbar({
  breadcrumbs,
  theme,
  onToggleTheme,
  onOpenMobileMenu,
  rightSlot,
}: {
  breadcrumbs: BreadcrumbItem[];
  theme: ThemeMode;
  onToggleTheme: (next?: ThemeMode) => void;
  onOpenMobileMenu: () => void;
  rightSlot?: React.ReactNode;
}) {
  return (
    <header className="h-14 px-4 sm:px-6 lg:px-8 border-b border-[#D4DFDA] dark:border-[#273957] bg-[#FFFFFF] dark:bg-[#17243B] flex items-center justify-between gap-4 sticky top-0 z-20 shrink-0">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Abrir menu lateral"
          className="lg:hidden inline-flex items-center justify-center w-8 h-8 rounded-[8px] border border-[#D4DFDA] dark:border-[#273957] bg-[#EBF2EF] dark:bg-[#121D31] text-[#30343B] dark:text-[#A4B5C7] hover:bg-[#DCE9E4] dark:hover:bg-[#1F304D] cursor-pointer shrink-0"
        >
          <Menu className="w-4 h-4" strokeWidth={1.65} />
        </button>
        <Breadcrumbs items={breadcrumbs} />
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {rightSlot}
        <ThemeToggle theme={theme} onToggle={onToggleTheme} />
      </div>
    </header>
  );
}
