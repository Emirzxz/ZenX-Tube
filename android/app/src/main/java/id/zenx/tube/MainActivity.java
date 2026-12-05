package id.zenx.tube;

import com.getcapacitor.BridgeActivity;

/**
 * Main Capacitor activity for ZenX Tube.
 *
 * Back-button handling is provided by the @capacitor/app plugin, which is
 * registered automatically and installed with this app: it walks the WebView
 * history on hardware back and only exits the app once there is no further
 * in-app history, giving native-feeling navigation (feed → video → back).
 */
public class MainActivity extends BridgeActivity {}
