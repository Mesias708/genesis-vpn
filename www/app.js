// Detectar si estamos corriendo dentro del APK Android con el plugin nativo
const NativeVpn = window.Capacitor?.Plugins?.GenesisVpn;

async function startConnection() {
  if (state.remainingSeconds <= 0) {
    showToast("¡Tiempo agotado! Añade tiempo para conectar.");
    return;
  }

  state.status = "connecting";
  btnConnect.className = "power-btn connecting";
  statusText.textContent = "CONECTANDO...";
  statusText.style.color = "var(--accent-amber)";

  const payload = document.getElementById("payload-select").value;
  const dns = document.getElementById("dns-select").value;

  addLog(`Iniciando servicio VpnService en Android...`, "info");
  addLog(`Servidor destino: ${state.selectedServer.name} (${state.selectedServer.ip})`, "info");
  addLog(`Inyectando método [${payload}] + DNS ${dns}...`, "warn");

  try {
    // Si está en el teléfono Android, pide permiso VPN real y activa la llave en la barra superior
    if (NativeVpn) {
      await NativeVpn.connect({
        ip: state.selectedServer.ip,
        dns: dns,
        payload: payload
      });
    }

    setTimeout(() => {
      if (state.status !== "connecting") return;
      state.status = "connected";
      btnConnect.className = "power-btn connected";
      pulseRing.classList.add("active");
      statusText.textContent = "CONECTADO Y PROTEGIDO";
      statusText.style.color = "var(--accent-green)";
      virtualIp.textContent = `IP Túnel: ${state.selectedServer.ip} (${state.selectedServer.flag})`;
      addLog(`¡Túnel VPN establecido con éxito! Tráfico encriptado.`, "success");
      showToast("Conectado a " + state.selectedServer.name);
      startCounters();
    }, 1200);

  } catch (err) {
    addLog(`Error de conexión: ${err.message || err}`, "error");
    disconnectVPN();
  }
}

async function disconnectVPN() {
  if (NativeVpn) {
    await NativeVpn.disconnect();
  }
  state.status = "disconnected";
  btnConnect.className = "power-btn disconnected";
  pulseRing.classList.remove("active");
  statusText.textContent = "DESCONECTADO";
  statusText.style.color = "var(--text-main)";
  virtualIp.textContent = "IP Local: 192.168.1.45 (Sin proteger)";
  document.getElementById("speed-down").textContent = "0.0 KB/s";
  document.getElementById("speed-up").textContent = "0.0 KB/s";
  clearInterval(state.timerInterval);
  clearInterval(state.speedInterval);
  addLog("Conexión VPN detenida.", "error");
}