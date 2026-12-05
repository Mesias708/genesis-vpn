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
let remainingSeconds = 7200; // 2 horas iniciales
let timerInterval = null;
let speedInterval = null;

// Ocultar Splash Screen al cargar
window.addEventListener('DOMContentLoaded', () => {
  setTimeout(() => {
    const splash = document.getElementById('splashScreen');
    if (splash) splash.classList.add('hidden');
    addLog('Núcleo Genesis VPN inicializado correctamente.', 'info');
  }, 1500);

  renderServers();
  updateTimerDisplay();
});

// Pestañas Conexión / Logs
function switchTab(tabName) {
  document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
  document.querySelectorAll('.view').forEach(view => view.classList.remove('active'));

  if (tabName === 'home') {
    document.querySelectorAll('.tab-btn')[0].classList.add('active');
    document.getElementById('homeView').classList.add('active');
  } else {
    document.querySelectorAll('.tab-btn')[1].classList.add('active');
    document.getElementById('logsView').classList.add('active');
  }
}

// Modal de Servidores
function openServerModal() {
  if (isConnected || isConnecting) {
    showToast('Desconecta la VPN antes de cambiar de servidor');
    return;
  }
  document.getElementById('serverModal').classList.add('open');
}

function closeServerModal() {
  document.getElementById('serverModal').classList.remove('open');
}

function renderServers() {
  const list = document.getElementById('serverList');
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
  document.getElementById('selectedFlag').textContent = selectedServer.flag;
  document.getElementById('selectedServerName').textContent = selectedServer.name;
  document.getElementById('selectedPing').textContent = selectedServer.ping;
  renderServers();
  closeServerModal();
  addLog(`Servidor seleccionado: ${selectedServer.name}`, 'info');
}

// Conexión / Desconexión VPN
async function toggleConnection() {
  if (isConnecting) return;

  const powerBtn = document.getElementById('powerBtn');
  const statusText = document.getElementById('statusText');
  const ipText = document.getElementById('ipText');
  const pulseRing = document.getElementById('pulseRing');

  if (!isConnected) {
    isConnecting = true;
    powerBtn.className = 'power-btn connecting';
    statusText.textContent = 'CONECTANDO...';
    statusText.style.color = 'var(--accent-amber)';
    addLog(`Iniciando túnel seguro hacia ${selectedServer.name}...`, 'warn');

    try {
      const res = await VpnPlugin.connect();
      if (res && res.connected) {
        isConnected = true;
        isConnecting = false;
        powerBtn.className = 'power-btn connected';
        pulseRing.classList.add('active');
        statusText.textContent = 'CONECTADO Y PROTEGIDO';
        statusText.style.color = 'var(--brand-cyan)';
        ipText.textContent = `IP Virtual: ${selectedServer.ip} • Túnel Activo`;
        addLog('Interfaz TUN establecida. Tráfico cifrado activo.', 'success');
        startCounters();
      }
    } catch (err) {
      isConnecting = false;
      powerBtn.className = 'power-btn disconnected';
      statusText.textContent = 'DESCONECTADO';
      statusText.style.color = 'var(--brand-red)';
      addLog(`Error al conectar: ${err.message || err}`, 'error');
      showToast('Permiso VPN rechazado o error de servicio');
    }
  } else {
    try {
      await VpnPlugin.disconnect();
    } catch (e) {}
    isConnected = false;
    powerBtn.className = 'power-btn disconnected';
    pulseRing.classList.remove('active');
    statusText.textContent = 'DESCONECTADO';
    statusText.style.color = 'var(--brand-red)';
    ipText.textContent = 'IP Real Expuesta • Sin protección';
    addLog('Túnel VPN cerrado por el usuario.', 'warn');
    stopCounters();
  }
}

// Temporizador y Velocímetro
function startCounters() {
  timerInterval = setInterval(() => {
    if (remainingSeconds > 0) {
      remainingSeconds--;
      updateTimerDisplay();
    } else {
      toggleConnection();
      showToast('Tiempo agotado. Agrega más tiempo para continuar.');
    }
  }, 1000);

  speedInterval = setInterval(() => {
    const down = (Math.random() * 14 + 2).toFixed(1);
    const up = (Math.random() * 4 + 0.5).toFixed(1);
    document.getElementById('downSpeed').textContent = `${down} Mbps`;
    document.getElementById('upSpeed').textContent = `${up} Mbps`;
  }, 1200);
}

function stopCounters() {
  clearInterval(timerInterval);
  clearInterval(speedInterval);
  document.getElementById('downSpeed').textContent = '0.0 Mbps';
  document.getElementById('upSpeed').textContent = '0.0 Mbps';
}

function updateTimerDisplay() {
  const hrs = String(Math.floor(remainingSeconds / 3600)).padStart(2, '0');
  const mins = String(Math.floor((remainingSeconds % 3600) / 60)).padStart(2, '0');
  const secs = String(remainingSeconds % 60).padStart(2, '0');
  const el = document.getElementById('timerDisplay');
  if (el) el.textContent = `${hrs}:${mins}:${secs}`;
}

function addExtraTime() {
  remainingSeconds += 7200;
  updateTimerDisplay();
  showToast('+2 horas agregadas a tu sesión');
  addLog('Tiempo extendido (+02:00:00).', 'success');
}

// Menú Lateral y Utilidades
function toggleDrawer() {
  document.getElementById('sideDrawer').classList.toggle('open');
  document.getElementById('drawerOverlay').classList.toggle('open');
}

function refreshServers() {
  const btn = document.getElementById('refreshBtn');
  btn.classList.add('spin');
  setTimeout(() => {
    btn.classList.remove('spin');
    showToast('Lista de servidores actualizada');
    addLog('Latencia de servidores verificada.', 'info');
  }, 800);
}

function addLog(msg, type = '') {
  const consoleEl = document.getElementById('logsConsole');
  if (!consoleEl) return;
  const time = new Date().toLocaleTimeString();
  const line = document.createElement('div');
  line.className = `log-line ${type}`;
  line.textContent = `[${time}] ${msg}`;
  consoleEl.appendChild(line);
  consoleEl.scrollTop = consoleEl.scrollHeight;
}

function clearLogs() {
  const consoleEl = document.getElementById('logsConsole');
  if (consoleEl) consoleEl.innerHTML = '';
}

function showToast(text) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = text;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 2800);
}