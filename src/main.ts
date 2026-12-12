import { createApp } from 'vue'
import LedgerHome from './features/ledger/LedgerHome.vue'
import { desktopStore, isDesktop, memoryStore } from './data/store'
import './style.css'
const preview=!isDesktop()
createApp(LedgerHome,{store:preview?memoryStore():desktopStore(),preview}).mount('#app')
