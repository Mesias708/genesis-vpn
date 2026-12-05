package com.messiahtec.genesisvpn;

import android.content.Intent;
import android.net.VpnService;
import android.os.ParcelFileDescriptor;
import java.io.IOException;

public class GenesisVpnService extends VpnService {
    private ParcelFileDescriptor vpnInterface = null;

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && "STOP".equals(intent.getAction())) {
            stopVpn();
            return START_NOT_STICKY;
        }
        String dns = (intent != null && intent.hasExtra("dns")) ? intent.getStringExtra("dns") : "1.1.1.1";
        startVpn(dns);
        return START_STICKY;
    }

    private void startVpn(String dnsServer) {
        if (vpnInterface != null) return;
        Builder builder = new Builder();
        builder.setSession("Genesis VPN")
               .addAddress("10.0.0.2", 24)
               .addDnsServer(dnsServer)
               .addRoute("0.0.0.0", 0);

        vpnInterface = builder.establish();
    }

    private void stopVpn() {
        try {
            if (vpnInterface != null) {
                vpnInterface.close();
                vpnInterface = null;
            }
        } catch (IOException e) {
            e.printStackTrace();
        }
        stopSelf();
    }
}