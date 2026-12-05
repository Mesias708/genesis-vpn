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

    private String pendingConfigJson = "";

    @PluginMethod
    public void connect(PluginCall call) {
        String host = call.getString("host", "");
        int port = call.getInt("port", 443);
        String uuid = call.getString("uuid", "");
        String sni = call.getString("sni", host);
        String path = call.getString("path", "/ws");

        // Detecta automáticamente si el puerto 10004 va sin TLS o si usa TLS (443 / 10002)
        String securityBlock = (port == 10004 || port == 80 || port == 8080)
            ? "\"security\":\"none\","
            : "\"security\":\"tls\",\"tlsSettings\":{\"serverName\":\"" + sni + "\",\"allowInsecure\":true},";

        pendingConfigJson = "{"
            + "\"log\":{\"loglevel\":\"warning\"},"
            + "\"inbounds\":[{"
            +   "\"tag\":\"tun-in\","
            +   "\"port\":0,"
            +   "\"protocol\":\"tun\","
            +   "\"settings\":{\"mtu\":1500}"
            + "}],"
            + "\"outbounds\":[{"
            +   "\"tag\":\"proxy\","
            +   "\"protocol\":\"vless\","
            +   "\"settings\":{\"vnext\":[{\"address\":\"" + host + "\",\"port\":" + port + ",\"users\":[{\"id\":\"" + uuid + "\",\"encryption\":\"none\"}]}]},"
            +   "\"streamSettings\":{"
            +     "\"network\":\"ws\","
            +     securityBlock
            +     "\"wsSettings\":{\"path\":\"" + path + "\",\"headers\":{\"Host\":\"" + sni + "\"}}"
            +   "}"
            + "}]"
            + "}";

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
        intent.setAction("CONNECT");
        intent.putExtra("CONFIG_JSON", pendingConfigJson);
        getContext().startService(intent);
    }
}