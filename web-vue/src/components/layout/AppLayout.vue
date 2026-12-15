<script setup lang="ts">
import NightSky from '@/components/NightSky.vue';
import NotificationBell from '@/components/NotificationBell.vue';
import SyncStatus from '@/components/SyncStatus.vue';
import Sidebar from '@/components/Sidebar.vue';
import MobileTabs from '@/components/MobileTabs.vue';
import StudyClock from '@/components/StudyClock.vue';
import PlayerBar from '@/components/player/PlayerBar.vue';
</script>

<template>
  <div class="relative min-h-dvh text-foreground">
    <NightSky />
    <NotificationBell />
    <SyncStatus />
    <Sidebar />
    <main class="md:pl-[248px]">
      <StudyClock variant="bar" />
      <div class="pb-[128px] md:pb-[96px]">
        <RouterView />
      </div>
    </main>
    <PlayerBar />
    <MobileTabs />
  </div>
</template>
