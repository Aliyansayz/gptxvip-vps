import React from 'react';
import { Sliders, Shield, Wallet, X } from 'lucide-react';
import { NavigationItem } from '../../../../../components/designSystem';
import { useIndicatorsConfig } from '../../stores/indicators_store';
import { InspectorPillar } from '../../stores/useUISlice';
import { ToolTab } from '../lab/LabNavigation';
import { Ohlc } from '../../functions/api/indicators/baseline';
import { Trade } from '../../../types/trading';
import { ExecutionRulesPillar } from './panels/ExecutionRulesPillar';
import { RiskTradeTypesPillar } from './panels/RiskTradeTypesPillar';
import { AccountBalanceSettingsPillar } from './panels/AccountBalanceSettingsPillar';

interface RightInspectorDrawerProps {
  activeTab: ToolTab;
  onTabChange: (tab: ToolTab) => void;
  alphaData: Ohlc[];
  betaData: Ohlc[];
  deltaData: Ohlc[];
  alphaInterval: number;
  displayTrades: Trade[];
  onLoadConfig: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onExportConfig: () => void;
}

export const RightInspectorDrawer: React.FC<RightInspectorDrawerProps> = ({
  activeTab,
  onTabChange,
  alphaData,
  betaData,
  deltaData,
  alphaInterval,
  displayTrades,
  onLoadConfig,
  onExportConfig,
}) => {
  const { inspectorOpen, setInspectorOpen, activePillar, setActivePillar } = useIndicatorsConfig();

  if (!inspectorOpen) return null;

  const pillars: { id: InspectorPillar; label: string; icon: React.ReactNode }[] = [
    { id: 'execution', label: 'Rules', icon: <Sliders className="w-3.5 h-3.5 shrink-0" /> },
    { id: 'risk', label: 'Risk', icon: <Shield className="w-3.5 h-3.5 shrink-0" /> },
    { id: 'account', label: 'Account', icon: <Wallet className="w-3.5 h-3.5 shrink-0" /> },
  ];

  return (
    <aside
      aria-label="Configuration Inspector"
      className="w-full lg:w-[400px] xl:w-[420px] shrink-0 border-t lg:border-t-0 lg:border-l border-zinc-800 bg-zinc-950 flex flex-col min-h-0"
    >
      {/* 3-Pillar Navigation Tabs */}
      <div className="flex items-center justify-between gap-1 border-b border-zinc-800 bg-zinc-900/60 p-2 shrink-0">
        <div className="grid grid-cols-3 gap-1.5 flex-1">
          {pillars.map((pillar) => (
            <NavigationItem
              key={pillar.id}
              selected={activePillar === pillar.id}
              onClick={() => setActivePillar(pillar.id)}
              style={{ minHeight: 34, padding: '6px 8px', fontSize: 12, gap: 6, justifyContent: 'center' }}
            >
              {pillar.icon}
              <span>{pillar.label}</span>
            </NavigationItem>
          ))}
        </div>
        <button
          type="button"
          aria-label="Close inspector"
          onClick={() => setInspectorOpen(false)}
          className="p-1.5 text-zinc-400 hover:text-zinc-100 rounded transition-colors lg:hidden"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Scrollable Active Pillar Content */}
      <div className="flex-1 overflow-y-auto p-3 custom-scrollbar min-h-0">
        {activePillar === 'execution' && (
          <ExecutionRulesPillar
            activeTab={activeTab}
            onTabChange={onTabChange}
            alphaData={alphaData}
            betaData={betaData}
            deltaData={deltaData}
          />
        )}
        {activePillar === 'risk' && <RiskTradeTypesPillar alphaData={alphaData} />}
        {activePillar === 'account' && (
          <AccountBalanceSettingsPillar
            alphaData={alphaData}
            alphaInterval={alphaInterval}
            displayTrades={displayTrades}
            onLoadConfig={onLoadConfig}
            onExportConfig={onExportConfig}
          />
        )}
      </div>
    </aside>
  );
};
