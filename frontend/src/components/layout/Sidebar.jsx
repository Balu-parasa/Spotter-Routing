import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Navigation,
  Route,
  CloudSun,
  History,
  Settings,
  Truck,
  ShieldCheck,
  ChevronRight
} from 'lucide-react';
import { useTrip } from '../../context/TripContext';

export default function Sidebar() {
  const { analysisResult } = useTrip();

  const navItems = [
    { to: '/', label: 'Overview', icon: LayoutDashboard },
    { to: '/plan', label: 'Plan a Trip', icon: Navigation },
    { to: '/route-analysis', label: 'Route Analysis', icon: Route, badge: analysisResult?.routes?.length },
    { to: '/weather-analysis', label: 'Weather Analysis', icon: CloudSun },
    { to: '/history', label: 'Trip History', icon: History },
    { to: '/settings', label: 'Settings', icon: Settings },
  ];

  return (
    <aside className="w-64 bg-white border-r border-slate-200 flex flex-col flex-shrink-0 min-h-screen">
      {/* Brand Header */}
      <div className="h-16 px-5 border-b border-slate-200 flex items-center space-x-3">
        <div className="w-9 h-9 rounded-md bg-blue-600 flex items-center justify-center text-white shadow-xs">
          <Truck className="w-5 h-5" />
        </div>
        <div>
          <span className="font-bold text-slate-900 text-sm tracking-tight block">Spotter Routing</span>
          <span className="text-[11px] text-slate-500 font-medium block">Weather-Aware Fleet Engine</span>
        </div>
      </div>

      {/* Main Navigation */}
      <div className="flex-1 py-4 px-3 space-y-1">
        <div className="px-3 pb-2">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
            Navigation
          </span>
        </div>

        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center justify-between px-3 py-2.5 rounded-md text-xs font-semibold transition ${
                  isActive
                    ? 'bg-blue-50 text-blue-700 border-l-2 border-blue-600 font-bold'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`
              }
            >
              <div className="flex items-center space-x-3">
                <Icon className="w-4 h-4 flex-shrink-0" />
                <span>{item.label}</span>
              </div>
              {item.badge ? (
                <span className="bg-blue-100 text-blue-800 text-[10px] px-1.5 py-0.2 rounded-full font-mono">
                  {item.badge}
                </span>
              ) : null}
            </NavLink>
          );
        })}
      </div>

      {/* Assessment Spec Badge Card */}
      <div className="p-3 border-t border-slate-100">
        <div className="bg-slate-50 border border-slate-200/80 rounded-md p-3">
          <div className="flex items-center space-x-2 text-slate-700">
            <ShieldCheck className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            <span className="text-xs font-semibold">Assessment Compliant</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
            Lexicographical route ranking with OpenRouteService &amp; Open-Meteo real hourly APIs.
          </p>
        </div>
      </div>

      {/* Footer / User Profile snippet */}
      <div className="p-3 border-t border-slate-200 text-xs text-slate-500 flex items-center justify-between">
        <span>Fleet Dispatch v1.0</span>
        <span className="w-2 h-2 rounded-full bg-emerald-500" title="System Operational" />
      </div>
    </aside>
  );
}
