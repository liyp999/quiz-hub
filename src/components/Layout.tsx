import { Outlet } from 'react-router-dom';
import { Toaster } from '@/components/ui/sonner';
import NightSky from '@/components/NightSky';
import Sidebar from '@/components/Sidebar';
import MobileTabs from '@/components/MobileTabs';
import PlayerProvider from '@/components/player/PlayerProvider';
import PlayerBar from '@/components/player/PlayerBar';

export const Layout = () => {
  return (
    <PlayerProvider>
      <div className="relative min-h-dvh text-foreground">
        <NightSky />
        <Sidebar />
        <main className="md:pl-[248px]">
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
