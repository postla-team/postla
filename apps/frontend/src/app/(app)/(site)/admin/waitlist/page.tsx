export const dynamic = 'force-dynamic';
import { AdminWaitlistComponent } from '@gitroom/frontend/components/admin/admin-waitlist.component';
import { Metadata } from 'next';
import { isGeneralServerSide } from '@gitroom/helpers/utils/is.general.server.side';

export const metadata: Metadata = {
  title: `${isGeneralServerSide() ? 'Postla' : 'Gitroom'} Admin Waitlist`,
  description: '',
};

export default async function Page() {
  return (
    <div className="bg-newBgColorInner flex-1 min-w-0 flex-col flex p-[20px] gap-[12px]">
      <AdminWaitlistComponent />
    </div>
  );
}
