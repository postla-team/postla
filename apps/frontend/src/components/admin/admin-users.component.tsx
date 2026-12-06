'use client';

import React, { FC, useCallback, useState } from 'react';
import useSWR from 'swr';
import { useFetch } from '@gitroom/helpers/utils/custom.fetch';
import { useUser } from '@gitroom/frontend/components/layout/user.context';
import { Button } from '@gitroom/react/form/button';
import { LoadingComponent } from '@gitroom/frontend/components/layout/loading';
import { useToaster } from '@gitroom/react/toaster/toaster';
import { AdminNav } from '@gitroom/frontend/components/admin/admin-nav.component';

interface AdminUserOrg {
  userOrgId: string;
  orgId: string;
  orgName: string;
  role: string;
  tier: string;
  period: string | null;
  channelsCount: number;
  postsCount: number;
}

interface AdminUserItem {
  id: string;
  email: string;
  name: string | null;
  providerName: string;
  activated: boolean;
  isSuperAdmin: boolean;
  createdAt: string;
  lastOnline: string;
  organizations: AdminUserOrg[];
}

interface AdminUsersResponse {
  items: AdminUserItem[];
  total: number;
  page: number;
  limit: number;
  summary: {
    totalUsers: number;
    paidOrgs: number;
    totalChannels: number;
    waitlistCount: number;
  };
}

const TIER_OPTIONS = ['FREE', 'STANDARD', 'TEAM', 'PRO', 'ULTIMATE'] as const;

export const AdminUsersComponent: FC = () => {
  const user = useUser();
  const fetch = useFetch();
  const toaster = useToaster();

  const [page, setPage] = useState(0);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [tierFilter, setTierFilter] = useState('');
  const [updatingOrgId, setUpdatingOrgId] = useState<string | null>(null);
  const [impersonatingId, setImpersonatingId] = useState<string | null>(null);

  const query = new URLSearchParams({
    page: String(page),
    limit: '25',
    ...(search ? { search } : {}),
    ...(tierFilter ? { tier: tierFilter } : {}),
  });

  const key = `/admin/users?${query.toString()}`;
  const { data, isLoading, error, mutate } = useSWR<AdminUsersResponse>(
    user?.isSuperAdmin ? key : null,
    async (url: string) => {
      const res = await fetch(url);
      if (!res.ok) {
        throw new Error('Failed to load users');
      }
      return res.json();
    },
    { revalidateOnFocus: false, revalidateOnReconnect: false }
  );

  const handleFilterSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      setPage(0);
      setSearch(searchInput.trim());
    },
    [searchInput]
  );

  const handleTierChange = useCallback(
    async (orgId: string, nextTier: string) => {
      setUpdatingOrgId(orgId);
      try {
        const res = await fetch('/admin/users/tier', {
          method: 'POST',
          body: JSON.stringify({ orgId, tier: nextTier, period: 'MONTHLY' }),
        });
        if (!res.ok) {
          throw new Error('Tier update failed');
        }
        toaster.show(`Plan ${nextTier} olarak güncellendi.`, 'success');
        await mutate();
      } catch {
        toaster.show('Plan güncellenemedi.', 'warning');
      } finally {
        setUpdatingOrgId(null);
      }
    },
    [fetch, mutate, toaster]
  );

  const handleImpersonate = useCallback(
    async (userOrgId: string) => {
      setImpersonatingId(userOrgId);
      try {
        const res = await fetch('/user/impersonate', {
          method: 'POST',
          body: JSON.stringify({ id: userOrgId }),
        });
        if (!res.ok) {
          throw new Error('Impersonate failed');
        }
        window.location.href = '/launches';
      } catch {
        toaster.show('Hesaba geçiş başarısız oldu.', 'warning');
        setImpersonatingId(null);
      }
    },
    [fetch, toaster]
  );

  if (!user?.isSuperAdmin) {
    return (
      <div className="text-textColor p-[20px]">
        You do not have access to this page.
      </div>
    );
  }

  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;

  return (
    <div className="flex flex-col gap-[16px] text-textColor">
      <AdminNav active="users" />

      <div className="flex flex-wrap items-center justify-between gap-[12px]">
        <div>
          <h1 className="text-[20px] font-[600]">Kullanıcılar ve Organizasyonlar</h1>
          <p className="text-[13px] opacity-70">
            Tüm kullanıcıları görüntüleyin, paket atayın veya tek tıkla hesaba geçin.
          </p>
        </div>
      </div>

      {/* KPI Cards */}
      {data?.summary && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-[12px]">
          <div className="border border-newTableBorder rounded-[8px] p-[14px] bg-newBgColorInner">
            <div className="text-[12px] opacity-70">Toplam Kullanıcı</div>
            <div className="text-[24px] font-[700]">
              {data.summary.totalUsers.toLocaleString('tr-TR')}
            </div>
          </div>
          <div className="border border-newTableBorder rounded-[8px] p-[14px] bg-newBgColorInner">
            <div className="text-[12px] opacity-70">Ücretli Organizasyon</div>
            <div className="text-[24px] font-[700]">
              {data.summary.paidOrgs.toLocaleString('tr-TR')}
            </div>
          </div>
          <div className="border border-newTableBorder rounded-[8px] p-[14px] bg-newBgColorInner">
            <div className="text-[12px] opacity-70">Toplam Aktif Kanal</div>
            <div className="text-[24px] font-[700]">
              {data.summary.totalChannels.toLocaleString('tr-TR')}
            </div>
          </div>
          <div className="border border-newTableBorder rounded-[8px] p-[14px] bg-newBgColorInner">
            <div className="text-[12px] opacity-70">Bekleme Listesi</div>
            <div className="text-[24px] font-[700]">
              {data.summary.waitlistCount.toLocaleString('tr-TR')}
            </div>
          </div>
        </div>
      )}

      {/* Search & Filter */}
      <form
        onSubmit={handleFilterSubmit}
        className="flex flex-wrap items-center gap-[10px]"
      >
        <input
          type="text"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="Ad veya e-posta ara..."
          className="h-[38px] px-[12px] rounded-[8px] bg-newBgColor border border-newTableBorder text-[13px] text-textColor min-w-[240px] outline-none"
        />
        <select
          value={tierFilter}
          onChange={(e) => {
            setTierFilter(e.target.value);
            setPage(0);
          }}
          className="h-[38px] px-[12px] rounded-[8px] bg-newBgColor border border-newTableBorder text-[13px] text-textColor outline-none"
        >
          <option value="">Tüm Planlar</option>
          {TIER_OPTIONS.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <Button type="submit">Filtrele</Button>
      </form>

      {isLoading ? (
        <LoadingComponent />
      ) : error ? (
        <div className="text-red-400 text-[13px]">
          Kullanıcı listesi yüklenemedi.
        </div>
      ) : !data?.items?.length ? (
        <div className="border border-newTableBorder rounded-[8px] p-[24px] text-[13px] opacity-75">
          Kullanıcı bulunamadı.
        </div>
      ) : (
        <div className="border border-newTableBorder rounded-[8px] overflow-x-auto">
          <table className="w-full text-left text-[13px] border-collapse">
            <thead>
              <tr className="bg-newBgColorInner border-b border-newTableBorder text-[11.5px] uppercase opacity-75">
                <th className="px-[12px] py-[10px]">Kullanıcı</th>
                <th className="px-[12px] py-[10px]">Organizasyon</th>
                <th className="px-[12px] py-[10px]">Kanal / Gönderi</th>
                <th className="px-[12px] py-[10px]">Plan</th>
                <th className="px-[12px] py-[10px]">Kayıt / Son Aktif</th>
                <th className="px-[12px] py-[10px] text-right">İşlem</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((item) => {
                const primaryOrg = item.organizations[0];
                return (
                  <tr
                    key={item.id}
                    className="border-b border-newTableBorder last:border-b-0 hover:bg-boxHover/40"
                  >
                    <td className="px-[12px] py-[10px]">
                      <div className="flex flex-col gap-[2px]">
                        <div className="flex items-center gap-[6px] font-[600]">
                          <span>{item.name || '(İsimsiz)'}</span>
                          {item.isSuperAdmin && (
                            <span className="px-[6px] py-[1px] rounded bg-purple-700 text-white text-[10px] font-[700]">
                              Admin
                            </span>
                          )}
                          <span className="px-[6px] py-[1px] rounded bg-newBgColorInner border border-newTableBorder text-[10px] opacity-75">
                            {item.providerName}
                          </span>
                        </div>
                        <div className="text-[12px] opacity-75">{item.email}</div>
                      </div>
                    </td>

                    <td className="px-[12px] py-[10px]">
                      {primaryOrg ? (
                        <div className="flex flex-col gap-[2px]">
                          <span className="font-[500]">{primaryOrg.orgName}</span>
                          {item.organizations.length > 1 && (
                            <span className="text-[11px] opacity-65">
                              +{item.organizations.length - 1} diğer organizasyon
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="opacity-50">—</span>
                      )}
                    </td>

                    <td className="px-[12px] py-[10px] whitespace-nowrap">
                      {primaryOrg ? (
                        <span>
                          {primaryOrg.channelsCount} kanal · {primaryOrg.postsCount} gönderi
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>

                    <td className="px-[12px] py-[10px]">
                      {primaryOrg ? (
                        <select
                          value={primaryOrg.tier}
                          disabled={updatingOrgId === primaryOrg.orgId}
                          onChange={(e) =>
                            handleTierChange(primaryOrg.orgId, e.target.value)
                          }
                          className="h-[32px] px-[8px] rounded-[6px] bg-newBgColor border border-newTableBorder text-[12px] font-[600] text-textColor outline-none disabled:opacity-50 cursor-pointer"
                        >
                          {TIER_OPTIONS.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                      ) : (
                        '—'
                      )}
                    </td>

                    <td className="px-[12px] py-[10px] text-[12px] opacity-75 whitespace-nowrap">
                      <div>{new Date(item.createdAt).toLocaleDateString('tr-TR')}</div>
                      <div className="opacity-70">
                        {new Date(item.lastOnline).toLocaleDateString('tr-TR')}
                      </div>
                    </td>

                    <td className="px-[12px] py-[10px] text-right">
                      {primaryOrg ? (
                        <button
                          type="button"
                          disabled={impersonatingId === primaryOrg.userOrgId}
                          onClick={() => handleImpersonate(primaryOrg.userOrgId)}
                          className="px-[10px] py-[5px] rounded-[6px] bg-[#0F3D36] hover:bg-[#134E45] border border-[#14B8A6]/45 text-[#5EEAD4] text-[12px] font-[600] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                        >
                          {impersonatingId === primaryOrg.userOrgId
                            ? 'Geçiliyor...'
                            : 'Hesaba Geç'}
                        </button>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {data && data.total > data.limit && (
        <div className="flex items-center justify-between text-[13px]">
          <div className="opacity-75">
            Sayfa {page + 1} / {totalPages} (Toplam {data.total})
          </div>
          <div className="flex items-center gap-[8px]">
            <Button
              type="button"
              disabled={page === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
            >
              Önceki
            </Button>
            <Button
              type="button"
              disabled={page + 1 >= totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Sonraki
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
