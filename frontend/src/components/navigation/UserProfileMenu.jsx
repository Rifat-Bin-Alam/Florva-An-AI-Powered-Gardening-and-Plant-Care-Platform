import React, { useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  User,
  Shield,
  Wrench,
  ChevronDown,
  LayoutDashboard,
  Settings,
  Globe,
  LogOut
} from 'lucide-react';
import Badge from '../common/Badge';
import { useAuth } from '../../context/AuthContext';

/**
 * Shared accessible profile dropdown menu for both Public Navbar
 * (when logged in on public pages) and Authenticated Dashboard Header.
 */
export default function UserProfileMenu({
  showDashboardLink = false,
  showPublicHomeLink = false
}) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleEscape = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  if (!user) return null;

  const roleConfig = {
    admin: {
      variant: 'danger',
      icon: Shield,
      dashboardPath: '/admin',
      avatarClass: 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
    },
    gardener: {
      variant: 'warning',
      icon: Wrench,
      dashboardPath: '/gardener',
      avatarClass: 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800'
    },
    customer: {
      variant: 'forest',
      icon: User,
      dashboardPath: '/customer',
      avatarClass: 'bg-forest-50 dark:bg-forest-950/70 text-forest-800 dark:text-sage-300 border-forest-200 dark:border-forest-800'
    }
  };

  const currentRole = roleConfig[user.role] || roleConfig.customer;
  const initials = (user.name || user.role || 'U')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();

  const handleLogout = () => {
    setOpen(false);
    logout();
    navigate('/login');
  };

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Open user account menu"
        className="flex items-center gap-2 px-2 py-1.5 rounded-lg border border-charcoal-200 dark:border-night-600 bg-white dark:bg-night-800 hover:border-forest-400 dark:hover:border-sage-500 hover:bg-offwhite-50 dark:hover:bg-night-700/70 transition-colors cursor-pointer"
      >
        <div
          className={`w-7 h-7 rounded-md border flex items-center justify-center text-[11px] font-bold shrink-0 ${currentRole.avatarClass}`}
        >
          {initials}
        </div>
        <div className="hidden lg:block text-left leading-tight">
          <span className="block text-xs font-semibold text-charcoal-900 dark:text-gray-100 max-w-[130px] truncate">
            {user.name}
          </span>
          <span className="block text-[10px] capitalize text-charcoal-500 dark:text-charcoal-400">
            {user.role}
          </span>
        </div>
        <ChevronDown
          className={`w-3.5 h-3.5 text-charcoal-500 dark:text-charcoal-400 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-60 rounded-xl bg-white dark:bg-night-800 border border-charcoal-200 dark:border-night-700 shadow-lg py-2 z-50"
        >
          {/* User Identity Header */}
          <div className="px-3.5 py-2.5 border-b border-charcoal-200/80 dark:border-night-700 space-y-1">
            <p className="text-xs font-bold text-charcoal-900 dark:text-gray-100 truncate">
              {user.name}
            </p>
            <p className="text-[11px] text-charcoal-500 dark:text-charcoal-400 truncate">
              {user.email}
            </p>
            <div className="pt-0.5">
              <Badge variant={currentRole.variant} size="sm" icon={currentRole.icon} className="capitalize">
                {user.role}
              </Badge>
            </div>
          </div>

          <div className="py-1">
            {showDashboardLink && (
              <Link
                to={currentRole.dashboardPath}
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-charcoal-700 dark:text-gray-200 hover:bg-offwhite-100 dark:hover:bg-night-700 hover:text-forest-900 dark:hover:text-sage-300 transition-colors"
              >
                <LayoutDashboard className="w-4 h-4 text-forest-700 dark:text-sage-400" />
                <span>My Dashboard</span>
              </Link>
            )}

            <Link
              to="/profile"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-charcoal-700 dark:text-gray-200 hover:bg-offwhite-100 dark:hover:bg-night-700 hover:text-forest-900 dark:hover:text-sage-300 transition-colors"
            >
              <Settings className="w-4 h-4 text-forest-700 dark:text-sage-400" />
              <span>Profile / Settings</span>
            </Link>

            {showPublicHomeLink && (
              <Link
                to="/"
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-charcoal-700 dark:text-gray-200 hover:bg-offwhite-100 dark:hover:bg-night-700 hover:text-forest-900 dark:hover:text-sage-300 transition-colors"
              >
                <Globe className="w-4 h-4 text-forest-700 dark:text-sage-400" />
                <span>Public Website</span>
              </Link>
            )}
          </div>

          <div className="border-t border-charcoal-200/80 dark:border-night-700 pt-1 mt-1 px-2">
            <button
              type="button"
              role="menuitem"
              onClick={handleLogout}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
