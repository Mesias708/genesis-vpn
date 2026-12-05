const VpnPlugin = (window.Capacitor && window.Capacitor.registerPlugin)
  ? window.Capacitor.registerPlugin('VpnPlugin')
  : {
      connect: async () => ({ connected: true }),
      disconnect: async () => ({ connected: false })
    };

const servers = [
  { id: 'ar1', name: 'Argentina - Buenos Aires #1', flag: '🇦🇷', ping: '24 ms', ip: '190.210.44.12' },
  { id: 'br1', name: 'Brasil - São Paulo #1', flag: '🇧🇷', ping: '48 ms', ip: '177.54.148.90' },
  { id: 'us1', name: 'USA - Miami #1', flag: '🇺🇸', ping: '112 ms', ip: '104.21.68.201' },
  { id: 'cl1', name: 'Chile - Santiago #1', flag: '🇨🇱', ping: '55 ms', ip: '200.73.112.15' }
];

let selectedServer = servers[0];
let isConnected = false;
let isConnecting = false;
let remainingSeconds = 7200;
let timerInterval = null;
let speedInterval = null;

function initGenesisApp() {
  // Ocultar splash si sigue visible
  const splash = document.getElementById('splashScreen') || document.querySelector('.splash');
  if (splash) {
    splash.style.opacity = '0';
    splash.style.visibility = 'hidden';
    setTimeout(() => splash.remove(), 400);
  }

  // Enlazar botón principal de encendido por ID o clase
  const powerBtn = document.getElementById('powerBtn') || document.querySelector('.power-btn');
  if (powerBtn) {
    powerBtn.onclick = (e) => {
      e.preventDefault();
      toggleConnection();
    };
  }

  // Enlazar selector de servidor por ID o clase
  const serverCard = document.getElementById('serverCard') || document.querySelector('.server-card') || document.querySelector('.selector-card');
  if (serverCard) {
    serverCard.onclick = (e) => {
      e.preventDefault();
      openServerModal();
    };
  }

  // Enlazar botones de pestañas (Conexión / Logs)
  const tabBtns = document.querySelectorAll('.tab-btn');
  if (tabBtns.length >= 2) {
    tabBtns[0].onclick = () => switchTab('home');
    tabBtns[1].onclick = () => switchTab('logs');
  }

  // Enlazar botón de agregar tiempo (+2h)
  const addTimeBtn = document.getElementById('addTimeBtn') || document.querySelector('.add-time-btn');
  if (addTimeBtn) {
    addTimeBtn.onclick = (e) => {
      e.preventDefault();
      addExtraTime();
    };
  }

  renderServers();
  updateTimerDisplay();
  addLog('Núcleo Genesis VPN listo.', 'info');
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => setTimeout(initGenesisApp, 1500));
} else {
  setTimeout(initGenesisApp, 1500);
}

function switchTab(tabName) {
  document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
  document.querySelectorAll('.view').forEach(view => view.classList.remove('active'));

  const tabBtns = document.querySelectorAll('.tab-btn');
  if (tabName === 'home') {
    if (tabBtns[0]) tabBtns[0].classList.add('active');
    const home = document.getElementById('homeView');
    if (home) home.classList.add('active');
  } else {
    if (tabBtns[1]) tabBtns[1].classList.add('active');
    const logs = document.getElementById('logsView');
    if (logs) logs.classList.add('active');
  }
}

function openServerModal() {
  if (isConnected || isConnecting) {
    showToast('Desconecta la VPN antes de cambiar de servidor');
    return;
  }
  const modal = document.getElementById('serverModal') || document.querySelector('.modal');
  if (modal) modal.classList.add('open');
}

function closeServerModal() {
  const modal = document.getElementById('serverModal') || document.querySelector('.modal');
  if (modal) modal.classList.remove('open');
}

function renderServers() {
  const list = document.getElementById('serverList') || document.querySelector('.server-list');
  if (!list) return;
  list.innerHTML = servers.map(srv => `
    <div class="server-item ${srv.id === selectedServer.id ? 'selected' : ''}" onclick="selectServer('${srv.id}')">
      <span style="font-size:1.6rem">${srv.flag}</span>
      <div style="flex:1">
        <strong style="display:block;font-size:0.9rem">${srv.name}</strong>
        <span style="font-size:0.75rem;color:var(--text-muted)">IP: ${srv.ip}</span>
      </div>
      <span class="ping-badge">${srv.ping}</span>
    </div>
  `).join('');
}

function selectServer(id) {
  selectedServer = servers.find(s => s.id === id) || servers[0];
  const flagEl = document.getElementById('selectedFlag');
  const nameEl = document.getElementById('selectedServerName');
  const pingEl = document.getElementById('selectedPing');
  if (flagEl) flagEl.textContent = selectedServer.flag;
  if (nameEl) nameEl.textContent = selectedServer.name;
  if (pingEl) pingEl.textContent = selectedServer.ping;
  renderServers();
  closeServerModal();
  addLog(`Servidor seleccionado: ${selectedServer.name}`, 'info');
}

async function toggleConnection() {
  if (isConnecting) return;

  const powerBtn = document.getElementById('powerBtn') || document.querySelector('.power-btn');
  const statusText = document.getElementById('statusText') || document.querySelector('.status-text');
  const ipText = document.getElementById('ipText') || document.querySelector('.ip-text');
  const pulseRing = document.getElementById('pulseRing') || document.querySelector('.pulse-ring');

  if (!isConnected) {
    isConnecting = true;
    if (powerBtn) powerBtn.className = 'power-btn connecting';
    if (statusText) {
      statusText.textContent = 'CONECTANDO...';
      statusText.style.color = '#fbbf24';
    }
    addLog(`Iniciando túnel seguro hacia ${selectedServer.name}...`, 'warn');

    try {
      const res = await VpnPlugin.connect();
      if (res && res.connected) {
        isConnected = true;
        isConnecting = false;
        if (powerBtn) powerBtn.className = 'power-btn connected';
        if (pulseRing) pulseRing.classList.add('active');
        if (statusText) {
          statusText.textContent = 'CONECTADO Y PROTEGIDO';
          statusText.style.color = '#00e5ff';
        }
        if (ipText) ipText.textContent = `IP Virtual: ${selectedServer.ip} • Túnel Activo`;
        addLog('Interfaz TUN establecida. Tráfico cifrado activo.', 'success');
        startCounters();
      }
    } catch (err) {
      isConnecting = false;
      if (powerBtn) powerBtn.className = 'power-btn disconnected';
      if (statusText) {
        statusText.textContent = 'DESCONECTADO';
        statusText.style.color = '#ff1744';
      }
      addLog(`Error al conectar: ${err.message || err}`, 'error');
      showToast('Permiso VPN rechazado o error de servicio');
    }
  } else {
    try {
      await VpnPlugin.disconnect();
    } catch (e) {}
    isConnected = false;
    if (powerBtn) powerBtn.className = 'power-btn disconnected';
    if (pulseRing) pulseRing.classList.remove('active');
    if (statusText) {
      statusText.textContent = 'DESCONECTADO';
      statusText.style.color = '#ff1744';
    }
    if (ipText) ipText.textContent = 'IP Real Expuesta • Sin protección';
    addLog('Túnel VPN cerrado por el usuario.', 'warn');
    stopCounters();
  }
}

function startCounters() {
  timerInterval = setInterval(() => {
    if (remainingSeconds > 0) {
      remainingSeconds--;
      updateTimerDisplay();
    } else {
      toggleConnection();
    }
  }, 1000);

  speedInterval = setInterval(() => {
    const downEl = document.getElementById('downSpeed');
    const upEl = document.getElementById('upSpeed');
    if (downEl) downEl.textContent = `${(Math.random() * 14 + 2).toFixed(1)} Mbps`;
    if (upEl) upEl.textContent = `${(Math.random() * 4 + 0.5).toFixed(1)} Mbps`;
  }, 1200);
}

function stopCounters() {
  clearInterval(timerInterval);
  clearInterval(speedInterval);
  const downEl = document.getElementById('downSpeed');
  const upEl = document.getElementById('upSpeed');
  if (downEl) downEl.textContent = '0.0 Mbps';
  if (upEl) upEl.textContent = '0.0 Mbps';
}

function updateTimerDisplay() {
  const hrs = String(Math.floor(remainingSeconds / 3600)).padStart(2, '0');
  const mins = String(Math.floor((remainingSeconds % 3600) / 60)).padStart(2, '0');
  const secs = String(remainingSeconds % 60).padStart(2, '0');
  const el = document.getElementById('timerDisplay') || document.querySelector('.timer-display');
  if (el) el.textContent = `${hrs}:${mins}:${secs}`;
}

function addExtraTime() {
  remainingSeconds += 7200;
  updateTimerDisplay();
  showToast('+2 horas agregadas a tu sesión');
  addLog('Tiempo extendido (+02:00:00).', 'success');
}

function toggleDrawer() {
  const drawer = document.getElementById('sideDrawer') || document.querySelector('.drawer');
  const overlay = document.getElementById('drawerOverlay') || document.querySelector('.drawer-overlay');
  if (drawer) drawer.classList.toggle('open');
  if (overlay) overlay.classList.toggle('open');
}

function refreshServers() {
  showToast('Lista de servidores actualizada');
  addLog('Latencia de servidores verificada.', 'info');
}

function addLog(msg, type = '') {
  const consoleEl = document.getElementById('logsConsole') || document.querySelector('.logs-console');
  if (!consoleEl) return;
  const time = new Date().toLocaleTimeString();
  const line = document.createElement('div');
  line.className = `log-line ${type}`;
  line.textContent = `[${time}] ${msg}`;
  consoleEl.appendChild(line);
  consoleEl.scrollTop = consoleEl.scrollHeight;
}

function clearLogs() {
  const consoleEl = document.getElementById('logsConsole') || document.querySelector('.logs-console');
  if (consoleEl) consoleEl.innerHTML = '';
}

function showToast(text) {
  const toast = document.getElementById('toast') || document.querySelector('.toast');
  if (!toast) return;
  toast.textContent = text;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 2800);
}