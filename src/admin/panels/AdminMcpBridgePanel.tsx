import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  KeyRound,
  Loader2,
  Plug,
  Plus,
  RefreshCw,
  Shield,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  ALL_MCP_KEY_SCOPES,
  type AdminMcpKeyDto,
  type McpKeyScope,
} from '../../shared/cmsPluginContracts';
import { cmsApiClient } from '../../services/cmsApiClient';

const DEFAULT_SELECTED_SCOPES: McpKeyScope[] = [
  'articles:read',
  'articles:write',
  'articles:schedule',
  'seo:read',
  'seo:write',
  'plugins:svg:read',
  'plugins:svg:write',
  'widgets:read',
  'widgets:write',
  'media:read',
  'media:write',
  'catalog:read',
  'catalog:write',
];

export const AdminMcpBridgePanel: React.FC = () => {
  const [keys, setKeys] = useState<AdminMcpKeyDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);

  const [label, setLabel] = useState('Claude Desktop / Coding Agent');
  const [selectedScopes, setSelectedScopes] = useState<McpKeyScope[]>(
    DEFAULT_SELECTED_SCOPES
  );
  const [expiresAt, setExpiresAt] = useState('');
  const [revealedToken, setRevealedToken] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://gptx.vip';
  const mcpEndpoint = `${origin}/mcp`;

  const loadKeys = useCallback(async () => {
    setLoading(true);
    try {
      const data = await cmsApiClient.listMcpKeys();
      setKeys(data);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to load MCP access keys'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadKeys();
  }, [loadKeys]);

  const toggleScope = (scope: McpKeyScope) => {
    setSelectedScopes((prev) =>
      prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope]
    );
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim()) {
      toast.error('Provide a descriptive key label');
      return;
    }
    if (selectedScopes.length === 0) {
      toast.error('Select at least one MCP scope');
      return;
    }
    setCreating(true);
    try {
      const created = await cmsApiClient.createMcpKey({
        label: label.trim(),
        scopes: selectedScopes,
        expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
      });
      setRevealedToken(created.secureStringId);
      setKeys((prev) => [created.key, ...prev]);
      toast.success('Scoped MCP key generated — copy the secret token now.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create MCP key');
    } finally {
      setCreating(false);
    }
  };

  const handleToggleActive = async (item: AdminMcpKeyDto) => {
    try {
      const updated = await cmsApiClient.setMcpKeyActive(item.id, !item.isActive);
      setKeys((prev) => prev.map((k) => (k.id === updated.id ? updated : k)));
      toast.success(
        updated.isActive ? 'MCP key re-enabled' : 'MCP key suspended'
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update key');
    }
  };

  const handleDelete = async (item: AdminMcpKeyDto) => {
    try {
      await cmsApiClient.deleteMcpKey(item.id);
      setKeys((prev) => prev.filter((k) => k.id !== item.id));
      toast.success('MCP key permanently revoked');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to revoke key');
    }
  };

  const copyText = (text: string, labelText: string) => {
    void navigator.clipboard.writeText(text);
    setCopiedKey(true);
    toast.success(`${labelText} copied`);
    setTimeout(() => setCopiedKey(false), 1800);
  };

  const clientConfigSnippet = JSON.stringify(
    {
      mcpServers: {
        'gptxvip-cms': {
          url: mcpEndpoint,
          headers: {
            Authorization: `Bearer ${revealedToken || '<PASTE_YOUR_GPTX_MCP_TOKEN>'}`,
          },
        },
      },
    },
    null,
    2
  );

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-zinc-800 bg-zinc-900/60 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#d8ff38]">
              <Plug className="h-3.5 w-3.5" />
              <span>Model Context Protocol (JSON-RPC 2.0)</span>
            </div>
            <h2 className="text-xl font-bold text-white">
              GPTX.VIP MCP Server &amp; Scoped Keys
            </h2>
            <p className="max-w-2xl text-xs leading-relaxed text-zinc-400">
              Connect Claude Desktop, Cursor, Windsurf, or automated publishing agents to write and
              schedule articles, manage <code className="text-zinc-200">/catalog</code> prompt
              libraries, upload &amp; clean R2 media/watermarks, author SVG visuals &amp; hybrid
              widgets, and run full SEO controls over authenticated bearer tokens.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <code className="rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono text-xs text-[#d8ff38]">
              {mcpEndpoint}
            </code>
            <button
              type="button"
              onClick={() => copyText(mcpEndpoint, 'MCP endpoint')}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs font-semibold text-zinc-200 hover:bg-zinc-800 cursor-pointer"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>Copy URL</span>
            </button>
          </div>
        </div>
      </div>

      {revealedToken && (
        <div className="rounded-3xl border border-[#d8ff38]/40 bg-[#d8ff38]/10 p-5 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#d8ff38]">
              <ShieldAlert className="h-4 w-4" />
              <span>Copy Token Now — Shown Once</span>
            </div>
            <button
              type="button"
              onClick={() => copyText(revealedToken, 'MCP token')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#d8ff38] px-3 py-1.5 text-xs font-bold text-black hover:bg-[#e5ff6e] cursor-pointer"
            >
              {copiedKey ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>Copy Secret</span>
            </button>
          </div>
          <code className="block break-all rounded-xl border border-zinc-800 bg-zinc-950 p-3 font-mono text-xs text-white">
            {revealedToken}
          </code>
          <pre className="overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-950 p-3 font-mono text-[11px] text-zinc-300">
            {clientConfigSnippet}
          </pre>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
        <form
          onSubmit={handleCreate}
          className="xl:col-span-2 rounded-3xl border border-zinc-800 bg-zinc-900/60 p-6 space-y-4"
        >
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <KeyRound className="h-4 w-4 text-[#d8ff38]" />
            <span>Issue Scoped Agent Key</span>
          </div>

          <label className="block space-y-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              Key Label
            </span>
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. Research Agent / CI SEO Runner"
              className="min-h-[42px] w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs text-white focus:border-[#d8ff38] focus:outline-none"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              Optional Expiry
            </span>
            <input
              type="datetime-local"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
              className="min-h-[42px] w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs text-white focus:border-[#d8ff38] focus:outline-none"
            />
          </label>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                Least-Privilege Scopes ({selectedScopes.length})
              </span>
              <button
                type="button"
                onClick={() =>
                  setSelectedScopes(
                    selectedScopes.length === ALL_MCP_KEY_SCOPES.length
                      ? [...DEFAULT_SELECTED_SCOPES]
                      : [...ALL_MCP_KEY_SCOPES]
                  )
                }
                className="text-[11px] font-semibold text-[#d8ff38] hover:underline cursor-pointer"
              >
                {selectedScopes.length === ALL_MCP_KEY_SCOPES.length
                  ? 'Reset Defaults'
                  : 'Select All'}
              </button>
            </div>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {ALL_MCP_KEY_SCOPES.map((scope) => {
                const active = selectedScopes.includes(scope);
                return (
                  <label
                    key={scope}
                    className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-[11px] font-mono cursor-pointer transition-colors ${
                      active
                        ? 'border-[#d8ff38]/50 bg-[#d8ff38]/10 text-[#d8ff38]'
                        : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={active}
                      onChange={() => toggleScope(scope)}
                      className="accent-[#d8ff38]"
                    />
                    <span className="truncate">{scope}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            disabled={creating}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#d8ff38] px-4 text-xs font-bold uppercase tracking-wider text-black hover:bg-[#e5ff6e] disabled:opacity-50 cursor-pointer"
          >
            {creating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
            <span>Generate MCP Token</span>
          </button>
        </form>

        <div className="xl:col-span-3 rounded-3xl border border-zinc-800 bg-zinc-900/60 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <Shield className="h-4 w-4 text-[#d8ff38]" />
              <span>Issued MCP Keys ({keys.length})</span>
            </div>
            <button
              type="button"
              onClick={() => void loadKeys()}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs text-zinc-300 hover:bg-zinc-800 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Refresh</span>
            </button>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-12 text-xs text-zinc-400">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Loading MCP keys…
            </div>
          ) : keys.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-950/60 p-8 text-center text-xs text-zinc-400">
              No MCP tokens issued yet. Create one on the left to connect AI agents over
              JSON-RPC 2.0 (`/mcp`).
            </div>
          ) : (
            <div className="space-y-3">
              {keys.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl border border-zinc-800 bg-zinc-950/80 p-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-white">
                          {item.label}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                            item.isActive
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-zinc-800 text-zinc-400'
                          }`}
                        >
                          {item.isActive ? 'Active' : 'Suspended'}
                        </span>
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] text-zinc-500">
                        Prefix: {item.keyPrefix}… · Requests: {item.requestCount}
                        {item.lastUsedAt
                          ? ` · Last used ${new Date(item.lastUsedAt).toLocaleString()}`
                          : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleToggleActive(item)}
                        className="min-h-[34px] rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-xs font-semibold text-zinc-200 hover:bg-zinc-800 cursor-pointer"
                      >
                        {item.isActive ? 'Suspend' : 'Enable'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(item)}
                        title="Revoke permanently"
                        className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {item.scopes.map((sc) => (
                      <span
                        key={sc}
                        className="rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-0.5 font-mono text-[10px] text-zinc-300"
                      >
                        {sc}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
