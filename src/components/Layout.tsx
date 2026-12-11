import { Outlet } from 'react-router-dom';
import { Toaster } from '@/components/ui/sonner';
import NightSky from '@/components/NightSky';
import NotificationBell from '@/components/NotificationBell';
import SyncStatus from '@/components/SyncStatus';
import Sidebar from '@/components/Sidebar';
import MobileTabs from '@/components/MobileTabs';
import StudyClock from '@/components/StudyClock';
import PlayerProvider from '@/components/player/PlayerProvider';
import PlayerBar from '@/components/player/PlayerBar';

export const Layout = () => {
  return (
    <PlayerProvider>
      <div className="relative min-h-dvh text-foreground">
        <NightSky />
        <NotificationBell />
        <SyncStatus />
        <Sidebar />
        <main className="md:pl-[248px]">
          {/* 手机上没有侧边栏，用顶部常驻条保证每个页面都能看到时钟 */}
          <StudyClock variant="bar" />
          <div className="pb-[128px] md:pb-[96px]">
            <Outlet />
          </div>
        </main>
        <PlayerBar />
        <MobileTabs />
        <Toaster />
      </div>
    </PlayerProvider>
  );
};
