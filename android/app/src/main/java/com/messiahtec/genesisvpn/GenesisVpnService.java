package com.messiahtec.genesisvpn;

import android.content.Intent;
import android.net.VpnService;
import android.os.Build;
import android.os.ParcelFileDescriptor;
import android.util.Log;
import libv2ray.CoreCallbackHandler;
import libv2ray.CoreController;
import libv2ray.Libv2ray;

public class GenesisVpnService extends VpnService {

    private static final String TAG = "GenesisVpnService";
    private ParcelFileDescriptor vpnInterface = null;
    private CoreController coreController = null;

    @Override
    public void onCreate() {
        super.onCreate();
        try {
            // Inicializa entorno Xray en la carpeta interna de la app
            Libv2ray.initCoreEnv(getFilesDir().getAbsolutePath(), "");
        } catch (Exception e) {
            Log.e(TAG, "Error iniciando entorno Xray: " + e.getMessage());
        }
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && "DISCONNECT".equals(intent.getAction())) {
            stopVpn();
            return START_NOT_STICKY;
        }

        String configJson = (intent != null) ? intent.getStringExtra("CONFIG_JSON") : "";
        if (configJson != null && !configJson.isEmpty()) {
            startVpn(configJson);
        }
        return START_STICKY;
    }

    private void startVpn(String configJson) {
        stopVpn();

        try {
            Builder builder = new Builder();
            builder.setSession("Genesis VPN");
            builder.setMtu(1500);
            builder.addAddress("10.0.0.2", 24);
            builder.addRoute("0.0.0.0", 0);
            builder.addDnsServer("1.1.1.1");
            builder.addDnsServer("8.8.8.8");

            // Excluir la propia app para evitar bucles infinitos en el túnel
            try {
                builder.addDisallowedApplication(getPackageName());
            } catch (Exception ignored) {}

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                builder.setMetered(false);
            }

            vpnInterface = builder.establish();
            if (vpnInterface == null) {
                Log.e(TAG, "No se pudo establecer la interfaz TUN");
                return;
            }

            final int tunFd = vpnInterface.getFd();

            coreController = Libv2ray.newCoreController(new CoreCallbackHandler() {
                @Override
                public long onEmitStatus(long l, String s) {
                    return 0;
                }

                @Override
                public long shutdown() {
                    stopVpn();
                    return 0;
                }

                @Override
                public long startup() {
                    return 0;
                }
            });

            // Arranca el núcleo Xray enlazado al descriptor TUN de Android
            coreController.startLoop(configJson, tunFd);
            Log.i(TAG, "Túnel Xray activo en FD: " + tunFd);

        } catch (Exception e) {
            Log.e(TAG, "Error al iniciar túnel Xray: " + e.getMessage());
            stopVpn();
        }
    }

    private void stopVpn() {
        try {
            if (coreController != null) {
                if (coreController.getIsRunning()) {
                    coreController.stopLoop();
                }
                coreController = null;
            }
        } catch (Exception e) {
            Log.e(TAG, "Error deteniendo Xray: " + e.getMessage());
        }

        try {
            if (vpnInterface != null) {
                vpnInterface.close();
                vpnInterface = null;
            }
        } catch (Exception e) {
            Log.e(TAG, "Error cerrando TUN: " + e.getMessage());
        }

        stopSelf();
    }

    @Override
    public void onDestroy() {
        stopVpn();
        super.onDestroy();
    }
}