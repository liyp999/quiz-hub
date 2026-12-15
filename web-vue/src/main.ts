import { createApp } from 'vue';
import { createPinia } from 'pinia';
import App from './App.vue';
import router from './router';
import { useAuthStore } from './stores/auth';
import { usePlayerStore } from './stores/player';
import './style.css';

const app = createApp(App);
const pinia = createPinia();
app.use(pinia);
app.use(router);

// 挂载后初始化会话与播放器数据（不阻塞首屏渲染）
const auth = useAuthStore(pinia);
const player = usePlayerStore(pinia);
auth.init();
player.init();

app.mount('#app');
