import React from 'react';
import { Link } from 'react-router-dom';
import {
  Sprout,
  LogOut,
  Globe,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from 'lucide-react';

/**
 * Reusable Dashboard Sidebar component.
 * Renders both the desktop/tablet collapsible sidebar and the mobile slide-out drawer.
 */
export default function DashboardSidebar({
  currentRole,
  sidebarLinks = [],
  collapsed = false,
  onToggleCollapse,
  mobileOpen = false,
  onCloseMobile,
  onLogout,
}) {
  const RoleIcon = currentRole.icon;

  const renderNavItem = (link, isCollapsed, closeDrawer) => {
    const IconComp = link.icon;
    const baseClasses = `group relative w-full text-left rounded-lg text-xs font-semibold flex items-center transition-colors ${
      isCollapsed ? 'justify-center px-2 py-2.5' : 'justify-between px-3 py-2.5'
    } ${
      link.active
        ? 'bg-forest-50 dark:bg-night-700 text-forest-900 dark:text-sage-300 border-l-[3px] border-forest dark:border-sage-400 shadow-2xs'
        : 'text-charcoal-700 dark:text-charcoal-300 hover:bg-offwhite-100 dark:hover:bg-night-700/60 hover:text-forest-900 dark:hover:text-sage-300'
    }`;

    const content = (
      <>
        <span
          className={`flex items-center ${
            isCollapsed ? 'justify-center' : 'gap-2.5 min-w-0'
          }`}
        >
          {IconComp && <IconComp className="w-4 h-4 shrink-0" />}
          {!isCollapsed && <span className="truncate">{link.label}</span>}
        </span>
        {!isCollapsed && link.count !== undefined && (
          <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-offwhite-200 dark:bg-night-900 text-charcoal-700 dark:text-charcoal-300 font-semibold shrink-0">
            {link.count}
          </span>
        )}
      </>
    );

    if (link.to) {
      return (
        <Link
          key={link.label}
          to={link.to}
          title={isCollapsed ? link.label : undefined}
          onClick={() => closeDrawer && closeDrawer()}
          className={baseClasses}
        >
          {content}
        </Link>
      );
    }

    return (
      <button
        key={link.label}
        type="button"
        title={isCollapsed ? link.label : undefined}
        onClick={() => {
          if (link.onClick) link.onClick();
          if (closeDrawer) closeDrawer();
        }}
        className={`${baseClasses} cursor-pointer`}
      >
        {content}
      </button>
    );
  };

  const renderSidebarBody = (isCollapsed, closeDrawer = null) => (
    <>
      <div
        className={`h-16 flex items-center ${
          isCollapsed ? 'justify-center px-2' : 'justify-between px-4'
        } border-b border-charcoal-200/80 dark:border-night-700 shrink-0`}
      >
        {!isCollapsed && (
          <Link
            to={currentRole.dashboardPath}
            onClick={() => closeDrawer && closeDrawer()}
            className="flex items-center gap-2.5 min-w-0 group"
          >
            <div className="w-8 h-8 rounded-lg bg-forest flex items-center justify-center text-white shrink-0 transition-transform group-hover:scale-105">
              <Sprout className="w-4 h-4 text-sage" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold tracking-tight text-forest-900 dark:text-gray-100 leading-tight truncate">
                FLORVA
              </p>
              <p className="text-[10px] font-semibold text-charcoal-500 dark:text-charcoal-400 truncate flex items-center gap-1">
                <RoleIcon className={`w-3 h-3 shrink-0 ${currentRole.color}`} />
                <span className="truncate">{currentRole.label}</span>
              </p>
            </div>
          </Link>
        )}

        {closeDrawer ? (
          <button
            type="button"
            onClick={closeDrawer}
            aria-label="Close navigation drawer"
            className="p-1.5 rounded-lg text-charcoal-600 dark:text-charcoal-300 hover:bg-offwhite-200 dark:hover:bg-night-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="p-1.5 rounded-lg text-charcoal-600 dark:text-charcoal-300 hover:bg-offwhite-200 dark:hover:bg-night-700 cursor-pointer"
          >
            {isCollapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        )}
      </div>

      <nav
        className="flex-1 overflow-y-auto px-2.5 py-3 space-y-1"
        aria-label="Dashboard navigation"
      >
        {sidebarLinks.map((link) =>
          renderNavItem(link, isCollapsed, closeDrawer)
        )}
      </nav>

      <div className="border-t border-charcoal-200/80 dark:border-night-700 p-2.5 space-y-1.5 shrink-0 bg-offwhite-50/70 dark:bg-night-900/40">
        <Link
          to="/"
          title={isCollapsed ? 'Public Website' : undefined}
          onClick={() => closeDrawer && closeDrawer()}
          className={`w-full rounded-lg border border-charcoal-200/80 dark:border-night-700 bg-white dark:bg-night-800 hover:bg-offwhite-100 dark:hover:bg-night-700 text-charcoal-700 dark:text-gray-200 text-xs font-semibold flex items-center transition-colors ${
            isCollapsed ? 'justify-center py-2' : 'justify-center gap-2 px-3 py-2'
          }`}
        >
          <Globe className="w-3.5 h-3.5 text-forest-700 dark:text-sage-400 shrink-0" />
          {!isCollapsed && <span>Public Website</span>}
        </Link>

        <button
          type="button"
          onClick={onLogout}
          title={isCollapsed ? 'Sign Out' : undefined}
          className={`w-full rounded-lg border border-charcoal-200 dark:border-night-700 bg-white dark:bg-night-800 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:border-rose-300 dark:hover:border-rose-800 text-charcoal-700 dark:text-gray-200 hover:text-rose-700 dark:hover:text-rose-300 text-xs font-semibold flex items-center transition-colors cursor-pointer ${
            isCollapsed ? 'justify-center py-2' : 'justify-center gap-2 px-3 py-2'
          }`}
        >
          <LogOut className="w-3.5 h-3.5 shrink-0" />
          {!isCollapsed && <span>Sign Out</span>}
        </button>
      </div>
    </>
  );

  return (
    <>
      <aside
        className={`hidden md:flex flex-col shrink-0 sticky top-0 h-screen bg-white dark:bg-night-800 border-r border-charcoal-200/80 dark:border-night-700 shadow-xs transition-all duration-200 z-30 ${
          collapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        {renderSidebarBody(collapsed)}
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-xs md:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-72 bg-white dark:bg-night-800 border-r border-charcoal-200 dark:border-night-700 shadow-2xl flex flex-col md:hidden transform transition-transform duration-200 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        aria-label="Mobile dashboard drawer"
      >
        {renderSidebarBody(false, onCloseMobile)}
      </aside>
    </>
  );
}
