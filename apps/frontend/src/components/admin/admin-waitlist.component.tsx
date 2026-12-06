'use client';

import React, { FC, useCallback, useState } from 'react';
import useSWR from 'swr';
import { useFetch } from '@gitroom/helpers/utils/custom.fetch';
import { useUser } from '@gitroom/frontend/components/layout/user.context';
import { Button } from '@gitroom/react/form/button';
import { LoadingComponent } from '@gitroom/frontend/components/layout/loading';
import { useToaster } from '@gitroom/react/toaster/toaster';
import { deleteDialog } from '@gitroom/react/helpers/delete.dialog';
import { AdminNav } from '@gitroom/frontend/components/admin/admin-nav.component';

interface WaitlistItem {
  id: string;
  email: string;
  selectedPlan: string;
  triggerSource: string;
  createdAt: string;
  user?: {
    id: string;
    name?: string | null;
    email: string;
  } | null;
}

interface WaitlistResponse {
  items: WaitlistItem[];
  total: number;
  page: number;
  limit: number;
  planCounts: { plan: string; count: number }[];
}

const PLAN_OPTIONS = [
  { value: '', label: 'Tüm Paketler' },
  { value: 'standard_monthly', label: 'standard_monthly' },
  { value: 'standard_yearly', label: 'standard_yearly' },
  { value: 'team_monthly', label: 'team_monthly' },
  { value: 'team_yearly', label: 'team_yearly' },
  { value: 'pro_monthly', label: 'pro_monthly' },
  { value: 'pro_yearly', label: 'pro_yearly' },
  { value: 'ultimate_monthly', label: 'ultimate_monthly' },
  { value: 'ultimate_yearly', label: 'ultimate_yearly' },
] as const;

function csvCell(value: string): string {
  const escaped = value.replace(/"/g, '""');
  return `"${escaped}"`;
}

export const AdminWaitlistComponent: FC = () => {
  const user = useUser();
  const fetch = useFetch();
  const toaster = useToaster();

  const [page, setPage] = useState(0);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [plan, setPlan] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const query = new URLSearchParams({
    page: String(page),
    limit: '25',
    ...(search ? { search } : {}),
    ...(plan ? { plan } : {}),
  });

  const key = `/admin/waitlist?${query.toString()}`;
  const { data, isLoading, error, mutate } = useSWR<WaitlistResponse>(
    user?.isSuperAdmin ? key : null,
    async (url: string) => {
      const res = await fetch(url);
      if (!res.ok) {
        throw new Error('Failed to load waitlist');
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

  const handleDelete = useCallback(
    async (item: WaitlistItem) => {
      const confirmed = await deleteDialog(
        `${item.email} kaydını bekleme listesinden silmek istiyor musunuz?`,
        'Evet, Sil'
      );
      if (!confirmed) return;

      setDeletingId(item.id);
      try {
        const res = await fetch(`/admin/waitlist/${item.id}`, {
          method: 'DELETE',
        });
        if (!res.ok) {
          throw new Error('Delete failed');
        }
        toaster.show('Kayıt bekleme listesinden silindi.', 'success');
        await mutate();
      } catch {
        toaster.show('Kayıt silinemedi.', 'warning');
      } finally {
        setDeletingId(null);
      }
    },
    [fetch, mutate, toaster]
  );

  const handleExportCsv = useCallback(() => {
    if (!data?.items?.length) return;
    const header = [
      'Email',
      'Selected Plan',
      'Trigger Source',
      'User Name',
      'Created At',
    ];
    const rows = data.items.map((item) => [
      csvCell(item.email),
      csvCell(item.selectedPlan),
      csvCell(item.triggerSource),
      csvCell(item.user?.name || item.user?.email || ''),
      csvCell(new Date(item.createdAt).toISOString()),
    ]);
    const csvContent =
      '\uFEFF' + [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `postla-waitlist-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }, [data?.items]);

  if (!user?.isSuperAdmin) {
    return (
      <div className="text-textColor p-[20px]">
        You do not have access to this page.
      </div>
    );
  }

  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;
  const totalAllPlans = (data?.planCounts || []).reduce(
    (sum, entry) => sum + entry.count,
    0
  );

  return (
    <div className="flex flex-col gap-[16px] text-textColor">
      <AdminNav active="waitlist" />

      <div className="flex flex-wrap items-center justify-between gap-[12px]">
        <div>
          <h1 className="text-[20px] font-[600]">Erken Erişim Bekleme Listesi</h1>
          <p className="text-[13px] opacity-70">
            Fiyatlandırma ve özellik kilitlerinden kayıt olan kurucu üye adayları.
          </p>
        </div>
        <Button
          type="button"
          onClick={handleExportCsv}
          disabled={!data?.items?.length}
        >
          CSV İndir
        </Button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-[12px]">
        <div className="border border-newTableBorder rounded-[8px] p-[14px] bg-newBgColorInner">
          <div className="text-[12px] opacity-70">Toplam Kayıt</div>
          <div className="text-[24px] font-[700]">
            {totalAllPlans.toLocaleString('tr-TR')}
          </div>
        </div>
        {(data?.planCounts || []).slice(0, 3).map((entry) => (
          <div
            key={entry.plan}
            className="border border-newTableBorder rounded-[8px] p-[14px] bg-newBgColorInner"
          >
            <div className="text-[12px] opacity-70 truncate">{entry.plan}</div>
            <div className="text-[24px] font-[700]">
              {entry.count.toLocaleString('tr-TR')}
            </div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <form
        onSubmit={handleFilterSubmit}
        className="flex flex-wrap items-center gap-[10px]"
      >
        <input
          type="text"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="E-posta veya kaynak ara..."
          className="h-[38px] px-[12px] rounded-[8px] bg-newBgColor border border-newTableBorder text-[13px] text-textColor min-w-[240px] outline-none"
        />
        <select
          value={plan}
          onChange={(e) => {
            setPlan(e.target.value);
            setPage(0);
          }}
          className="h-[38px] px-[12px] rounded-[8px] bg-newBgColor border border-newTableBorder text-[13px] text-textColor outline-none"
        >
          {PLAN_OPTIONS.map((opt) => (
            <option key={opt.value || 'all'} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        <Button type="submit">Filtrele</Button>
      </form>

      {isLoading ? (
        <LoadingComponent />
      ) : error ? (
        <div className="text-red-400 text-[13px]">
          Bekleme listesi yüklenemedi.
        </div>
      ) : !data?.items?.length ? (
        <div className="border border-newTableBorder rounded-[8px] p-[24px] text-[13px] opacity-75">
          Kayıt bulunamadı.
        </div>
      ) : (
        <div className="border border-newTableBorder rounded-[8px] overflow-x-auto">
          <table className="w-full text-left text-[13px] border-collapse">
            <thead>
              <tr className="bg-newBgColorInner border-b border-newTableBorder text-[11.5px] uppercase opacity-75">
                <th className="px-[12px] py-[10px]">E-posta</th>
                <th className="px-[12px] py-[10px]">Seçilen Paket</th>
                <th className="px-[12px] py-[10px]">Kaynak</th>
                <th className="px-[12px] py-[10px]">Bağlı Kullanıcı</th>
                <th className="px-[12px] py-[10px]">Kayıt Tarihi</th>
                <th className="px-[12px] py-[10px] text-right">İşlem</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((item) => (
                <tr
                  key={item.id}
                  className="border-b border-newTableBorder last:border-b-0 hover:bg-boxHover/40"
                >
                  <td className="px-[12px] py-[10px] font-[500]">
                    {item.email}
                  </td>
                  <td className="px-[12px] py-[10px]">
                    <span className="px-[8px] py-[2px] rounded-[6px] bg-[#0F3D36] text-[#5EEAD4] text-[12px] font-[600]">
                      {item.selectedPlan}
                    </span>
                  </td>
                  <td className="px-[12px] py-[10px] opacity-80">
                    {item.triggerSource}
                  </td>
                  <td className="px-[12px] py-[10px] opacity-80">
                    {item.user ? item.user.name || item.user.email : 'Misafir'}
                  </td>
                  <td className="px-[12px] py-[10px] opacity-75 whitespace-nowrap">
                    {new Date(item.createdAt).toLocaleString('tr-TR')}
                  </td>
                  <td className="px-[12px] py-[10px] text-right">
                    <button
                      type="button"
                      disabled={deletingId === item.id}
                      onClick={() => handleDelete(item)}
                      className="px-[10px] py-[4px] rounded-[6px] bg-red-600/85 hover:bg-red-600 text-white text-[12px] font-[600] disabled:opacity-50 cursor-pointer"
                    >
                      {deletingId === item.id ? 'Siliniyor...' : 'Sil'}
                    </button>
                  </td>
                </tr>
              ))}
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
