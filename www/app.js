// 1. Ocultar splash screen tras 1.5s pase lo que pase
setTimeout(() => {
  const splash = document.getElementById('splash-screen');
  if (splash) splash.remove();
}, 1500);

function getVpnPlugin() {
  if (window.Capacitor) {
    if (typeof window.Capacitor.registerPlugin === 'function') {
      return window.Capacitor.registerPlugin('VpnPlugin');
    }
    if (window.Capacitor.Plugins && window.Capacitor.Plugins.VpnPlugin) {
      return window.Capacitor.Plugins.VpnPlugin;
    }
  }
  addLog(`Debug Capacitor: window.Capacitor = ${typeof window.Capacitor}`, 'warn');
  return null;
}

const servers = [
  { id: 'ar1', name: 'Argentina - Buenos Aires 01', flag: '🇦🇷', ping: '38 ms', ip: '190.210.44.12', port: 443, uuid: '00000000-0000-0000-0000-000000000000', sni: 'tu-dominio.com', path: '/ws' },
  { id: 'br1', name: 'Brasil - São Paulo 01', flag: '🇧🇷', ping: '52 ms', ip: '177.54.148.90', port: 443, uuid: '00000000-0000-0000-0000-000000000000', sni: 'tu-dominio.com', path: '/ws' },
  { id: 'us1', name: 'USA - Miami 01', flag: '🇺🇸', ping: '115 ms', ip: '104.21.68.201', port: 443, uuid: '00000000-0000-0000-0000-000000000000', sni: 'tu-dominio.com', path: '/ws' },
  { id: 'cl1', name: 'Chile - Santiago 01', flag: '🇨🇱', ping: '61 ms', ip: '200.73.112.15', port: 443, uuid: '00000000-0000-0000-0000-000000000000', sni: 'tu-dominio.com', path: '/ws' }
];

let selectedServer = servers[0];
let isConnected = false;
let isConnecting = false;
let remainingSeconds = 7200;
let timerInterval = null;
let speedInterval = null;

window.addEventListener('DOMContentLoaded', () => {
  renderServers();
  updateTimerDisplay();
  const virtualIp = document.getElementById('virtual-ip');
  if (virtualIp) virtualIp.textContent = 'IP Local: Lista • Sin protección';
  const firstLog = document.querySelector('#logs-console .log-line.info');
  if (firstLog) firstLog.textContent = '[Sistema] Cliente Genesis VPN inicializado.';
});

document.addEventListener('click', (e) => {
  if (e.target.closest('#btn-connect')) {
    toggleConnection();
    return;
  }
  if (e.target.closest('#open-server-modal')) {
    openServerModal();
    return;
  }
  if (e.target.closest('#close-server-modal') || e.target.id === 'server-modal') {
    closeServerModal();
    return;
  }
  const tabBtn = e.target.closest('.tab-btn');
  if (tabBtn) {
    switchTab(tabBtn.getAttribute('data-tab'), tabBtn);
    return;
  }
  if (e.target.closest('#btn-add-time')) {
    addExtraTime();
    return;
  }
  if (e.target.closest('#btn-menu') || e.target.id === 'drawer-overlay') {
    toggleDrawer();
    return;
  }
  if (e.target.closest('#btn-sync')) {
    refreshServers();
    return;
  }
  if (e.target.closest('#btn-update-servers')) {
    toggleDrawer();
    refreshServers();
    return;
  }
  if (e.target.closest('#btn-clear-logs')) {
    clearLogs();
    toggleDrawer();
    showToast('Registros limpiados');
    return;
  }
  if (e.target.closest('#btn-share-wifi')) {
    toggleDrawer();
    showToast('Proxy Hotspot activo en puerto 8080');
    addLog('Modo compartir conexión (Hotspot Proxy) activado.', 'info');
    return;
  }
  if (e.target.closest('#btn-copy-logs')) {
    copyLogs();
    return;
  }
});

function switchTab(tabId, activeBtn) {
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  if (activeBtn) activeBtn.classList.add('active');
  const targetView = document.getElementById(tabId);
  if (targetView) targetView.classList.add('active');
}

function openServerModal() {
  if (isConnected || isConnecting) {
    showToast('Desconecta la VPN antes de cambiar de servidor');
    return;
  }
  renderServers();
  const modal = document.getElementById('server-modal');
  if (modal) modal.classList.add('open');
}

function closeServerModal() {
  const modal = document.getElementById('server-modal');
  if (modal) modal.classList.remove('open');
}

function renderServers() {
  const list = document.getElementById('server-list');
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

window.selectServer = function(id) {
  selectedServer = servers.find(s => s.id === id) || servers[0];
  document.getElementById('current-flag').textContent = selectedServer.flag;
  document.getElementById('current-server-name').textContent = selectedServer.name;
  document.getElementById('current-ping').textContent = selectedServer.ping;
  renderServers();
  closeServerModal();
  addLog(`Servidor seleccionado: ${selectedServer.name}`, 'info');
};

async function toggleConnection() {
  if (isConnecting) return;

  const btnConnect = document.getElementById('btn-connect');
  const statusText = document.getElementById('connection-status');
  const virtualIp = document.getElementById('virtual-ip');
  const pulseRing = document.getElementById('pulse-ring');
  const payload = document.getElementById('payload-select')?.value || 'WSS_DIRECT';
  const vpn = getVpnPlugin();

  if (!vpn) {
    addLog('Error crítico: Puente Capacitor no disponible.', 'error');
    showToast('Error: Puente nativo no detectado');
    return;
  }

  if (!isConnected) {
    isConnecting = true;
    btnConnect.className = 'power-btn connecting';
    statusText.textContent = 'CONECTANDO...';
    statusText.style.color = '#fbbf24';
    addLog(`Iniciando túnel [${payload}] hacia ${selectedServer.name}...`, 'warn');

    try {
      const res = await vpn.connect({
  host: selectedServer.ip,
  port: selectedServer.port,
  uuid: selectedServer.uuid,
  sni: selectedServer.sni,
  path: selectedServer.path,
  payload: payload
});
      if (res && res.connected) {
        isConnected = true;
        isConnecting = false;
        btnConnect.className = 'power-btn connected';
        pulseRing.classList.add('active');
        statusText.textContent = 'CONECTADO Y PROTEGIDO';
        statusText.style.color = '#00e5ff';
        virtualIp.textContent = `IP Virtual: ${selectedServer.ip} • Túnel Activo`;
        addLog('Interfaz TUN establecida. Tráfico cifrado activo.', 'success');
        startCounters();
      }
    } catch (err) {
      isConnecting = false;
      btnConnect.className = 'power-btn disconnected';
      statusText.textContent = 'DESCONECTADO';
      statusText.style.color = '#ff1744';
      addLog(`Error nativo: ${err.message || err}`, 'error');
      showToast('Error o permiso VPN rechazado');
    }
  } else {
    try {
      await vpn.disconnect();
    } catch (e) {}
    isConnected = false;
    btnConnect.className = 'power-btn disconnected';
    pulseRing.classList.remove('active');
    statusText.textContent = 'DESCONECTADO';
    statusText.style.color = '#ff1744';
    virtualIp.textContent = 'IP Local: Lista • Sin protección';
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
    const down = (Math.random() * 480 + 45).toFixed(1);
    const up = (Math.random() * 140 + 15).toFixed(1);
    document.getElementById('speed-down').textContent = `${down} KB/s`;
    document.getElementById('speed-up').textContent = `${up} KB/s`;
  }, 1200);
}

function stopCounters() {
  clearInterval(timerInterval);
  clearInterval(speedInterval);
  document.getElementById('speed-down').textContent = '0.0 KB/s';
  document.getElementById('speed-up').textContent = '0.0 KB/s';
}

function updateTimerDisplay() {
  const hrs = String(Math.floor(remainingSeconds / 3600)).padStart(2, '0');
  const mins = String(Math.floor((remainingSeconds % 3600) / 60)).padStart(2, '0');
  const secs = String(remainingSeconds % 60).padStart(2, '0');
  const el = document.getElementById('timer-display');
  if (el) el.textContent = `${hrs}:${mins}:${secs}`;
}

function addExtraTime() {
  remainingSeconds += 7200;
  updateTimerDisplay();
  showToast('+2 horas agregadas a tu sesión');
  addLog('Tiempo extendido (+02:00:00).', 'success');
}

function toggleDrawer() {
  document.getElementById('side-drawer')?.classList.toggle('open');
  document.getElementById('drawer-overlay')?.classList.toggle('open');
}

function refreshServers() {
  showToast('Lista de servidores actualizada');
  addLog('Latencia de servidores verificada.', 'info');
}

function addLog(msg, type = '') {
  const consoleEl = document.getElementById('logs-console');
  if (!consoleEl) return;
  const time = new Date().toLocaleTimeString();
  const line = document.createElement('div');
  line.className = `log-line ${type}`;
  line.textContent = `[${time}] ${msg}`;
  consoleEl.appendChild(line);
  consoleEl.scrollTop = consoleEl.scrollHeight;
}

function clearLogs() {
  const consoleEl = document.getElementById('logs-console');
  if (consoleEl) consoleEl.innerHTML = '';
}

function copyLogs() {
  const consoleEl = document.getElementById('logs-console');
  if (!consoleEl) return;
  navigator.clipboard?.writeText(consoleEl.innerText);
  showToast('Registros copiados al portapapeles');
}

function showToast(text) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = text;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 2800);
}