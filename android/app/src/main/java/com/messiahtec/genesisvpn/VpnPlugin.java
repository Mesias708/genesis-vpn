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

@CapacitorPlugin(name = "VpnPlugin")
public class VpnPlugin extends Plugin {

    @PluginMethod
    public void connect(PluginCall call) {
        Intent intent = VpnService.prepare(getContext());
        if (intent != null) {
            startActivityForResult(call, intent, "vpnPermissionResult");
        } else {
            startVpnService();
            JSObject ret = new JSObject();
            ret.put("connected", true);
            call.resolve(ret);
        }
    }

    @ActivityCallback
    private void vpnPermissionResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() == Activity.RESULT_OK) {
            startVpnService();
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
        intent.setAction("DISCONNECT");
        getContext().startService(intent);
        JSObject ret = new JSObject();
        ret.put("connected", false);
        call.resolve(ret);
    }

    private void startVpnService() {
        Intent intent = new Intent(getContext(), GenesisVpnService.class);
        getContext().startService(intent);
    }
}