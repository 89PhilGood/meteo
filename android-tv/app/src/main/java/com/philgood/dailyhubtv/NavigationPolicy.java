package com.philgood.dailyhubtv;

import java.net.URI;
import java.util.Locale;

/** Classifies WebView navigations without trusting URL prefixes or suffixes. */
public final class NavigationPolicy {
    public enum Decision { INTERNAL, EXTERNAL, BLOCKED }

    private static final String DASHBOARD_HOST = "89philgood.github.io";
    private static final String DASHBOARD_PATH = "/meteo";

    private NavigationPolicy() { }

    public static Decision classify(String rawUrl) {
        if (rawUrl == null || rawUrl.trim().isEmpty()) return Decision.BLOCKED;
        final URI uri;
        try {
            uri = new URI(rawUrl.trim());
        } catch (Exception ignored) {
            return Decision.BLOCKED;
        }

        String scheme = uri.getScheme();
        if (scheme == null) return Decision.BLOCKED;
        scheme = scheme.toLowerCase(Locale.ROOT);

        if ("blob".equals(scheme) || "about".equals(scheme)) return Decision.INTERNAL;
        if ("mailto".equals(scheme) || "tel".equals(scheme) || "sms".equals(scheme)) {
            return Decision.EXTERNAL;
        }
        if (!"https".equals(scheme) && !"http".equals(scheme)) return Decision.BLOCKED;

        String host = uri.getHost();
        if (host == null) return Decision.BLOCKED;
        // Normalize dot segments before checking the path. Otherwise a URL such as
        // /meteo/../other could be misclassified as an internal dashboard page.
        String path = uri.normalize().getPath() == null ? "" : uri.normalize().getPath();
        boolean trustedPort = uri.getPort() == -1 || ("https".equals(scheme) && uri.getPort() == 443);
        boolean trustedDashboard = "https".equals(scheme)
                && DASHBOARD_HOST.equals(host.toLowerCase(Locale.ROOT))
                && trustedPort
                && uri.getRawUserInfo() == null
                && (DASHBOARD_PATH.equals(path) || path.startsWith(DASHBOARD_PATH + "/"));
        return trustedDashboard ? Decision.INTERNAL : Decision.EXTERNAL;
    }
}
