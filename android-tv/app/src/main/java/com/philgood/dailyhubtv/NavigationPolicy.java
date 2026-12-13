package com.philgood.dailyhubtv;

import java.net.URI;
import java.util.ArrayDeque;
import java.util.Deque;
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

        if ("about".equals(scheme)) {
            return "blank".equalsIgnoreCase(uri.getRawSchemeSpecificPart())
                    ? Decision.INTERNAL : Decision.BLOCKED;
        }
        if ("blob".equals(scheme)) {
            try {
                URI origin = new URI(uri.getRawSchemeSpecificPart());
                return isTrustedDashboardOrigin(origin) ? Decision.INTERNAL : Decision.BLOCKED;
            } catch (Exception ignored) {
                return Decision.BLOCKED;
            }
        }
        if ("mailto".equals(scheme) || "tel".equals(scheme) || "sms".equals(scheme)) {
            return Decision.EXTERNAL;
        }
        if (!"https".equals(scheme) && !"http".equals(scheme)) return Decision.BLOCKED;

        return isTrustedDashboard(uri) ? Decision.INTERNAL : Decision.EXTERNAL;
    }

    private static boolean isTrustedDashboard(URI uri) {
        String scheme = uri.getScheme();
        String host = uri.getHost();
        if (scheme == null || host == null) return false;
        scheme = scheme.toLowerCase(Locale.ROOT);
        boolean trustedPort = uri.getPort() == -1 || ("https".equals(scheme) && uri.getPort() == 443);
        if (!"https".equals(scheme)
                || !DASHBOARD_HOST.equals(host.toLowerCase(Locale.ROOT))
                || !trustedPort
                || uri.getRawUserInfo() != null) return false;

        String path = normalizeDecodedPath(uri.getPath());
        return DASHBOARD_PATH.equals(path) || path.startsWith(DASHBOARD_PATH + "/");
    }

    // Blob URLs inherit the creator's origin. Their path is an opaque blob ID,
    // not the dashboard route, so validate only the HTTPS origin here.
    private static boolean isTrustedDashboardOrigin(URI uri) {
        String scheme = uri.getScheme();
        String host = uri.getHost();
        if (scheme == null || host == null) return false;
        boolean trustedPort = uri.getPort() == -1 || ("https".equalsIgnoreCase(scheme) && uri.getPort() == 443);
        return "https".equalsIgnoreCase(scheme)
                && DASHBOARD_HOST.equals(host.toLowerCase(Locale.ROOT))
                && trustedPort
                && uri.getRawUserInfo() == null;
    }

    private static String normalizeDecodedPath(String path) {
        if (path == null || path.isEmpty()) return "/";
        Deque<String> segments = new ArrayDeque<>();
        for (String segment : path.split("/", -1)) {
            if (segment.isEmpty() || ".".equals(segment)) continue;
            if ("..".equals(segment)) {
                if (!segments.isEmpty()) segments.removeLast();
            } else {
                segments.addLast(segment);
            }
        }
        StringBuilder normalized = new StringBuilder("/");
        for (String segment : segments) {
            if (normalized.length() > 1) normalized.append('/');
            normalized.append(segment);
        }
        if (path.endsWith("/") && normalized.length() > 1) normalized.append('/');
        return normalized.toString();
    }
}
