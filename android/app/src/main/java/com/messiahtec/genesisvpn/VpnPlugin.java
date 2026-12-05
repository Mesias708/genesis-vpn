package com.messiahtec.genesisvpn;

import android.app.Activity;
import android.content.Intent;
import android.net.VpnService;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "GenesisVpn")
public class VpnPlugin extends Plugin {

    @PluginMethod
    public void connect(PluginCall call) {
        String dns = call.getString("dns", "1.1.1.1");
        Intent intent = VpnService.prepare(getContext());

        if (intent != null) {
            // El usuario aún no dio permiso VPN: abrimos el diálogo oficial de Android
            saveCall(call);
            startActivityForResult(call, intent, "vpnPermissionResult");
        } else {
            // Ya tiene permiso: arrancamos el servicio directamente
            startService(dns);
            JSObject ret = new JSObject();
            ret.put("connected", true);
            call.resolve(ret);
        }
    }

    @ActivityCallback
    private void vpnPermissionResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() == Activity.RESULT_OK) {
            String dns = call.getString("dns", "1.1.1.1");
            startService(dns);
            JSObject ret = new JSObject();
            ret.put("connected", true);
            call.resolve(ret);
        } else {
            call.reject("Permiso VPN denegado por el usuario");
        }
    }

    @PluginMethod
    public void disconnect(PluginCall call) {
        Intent intent = new Intent(getContext(), GenesisVpnService.class);
        intent.setAction("STOP");
        getContext().startService(intent);
        JSObject ret = new JSObject();
        ret.put("disconnected", true);
        call.resolve(ret);
    }

    private void startService(String dns) {
        Intent intent = new Intent(getContext(), GenesisVpnService.class);
        intent.putExtra("dns", dns);
        getContext().startService(intent);
    }
}