import { AdminSidebar } from '@/components/admin/AdminSidebar';
import { AdminLoadingProvider } from '@/components/admin/AdminLoadingProvider';
import { getAdminUser } from '@/lib/auth';
import { redirect } from 'next/navigation';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await getAdminUser();
  if (!session) redirect('/admin/login');
  return (
    <AdminLoadingProvider>
      <div className="min-h-screen bg-[#faf8ff] font-dm-sans">
        <AdminSidebar role={session.role} />
        <div className="min-h-screen flex flex-col lg:pl-64">
          <main className="flex-1 min-w-0 p-4 sm:p-6 xl:p-8">
            {children}
          </main>
        </div>
      </div>
    </AdminLoadingProvider>
  );
}
