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
        <div className="pl-64 min-h-screen flex flex-col">
          <main className="flex-1 min-w-0 p-6 md:p-8">
            {children}
          </main>
        </div>
      </div>
    </AdminLoadingProvider>
  );
}
