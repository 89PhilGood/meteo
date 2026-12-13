package com.philgood.dailyhubtv;

import static org.junit.Assert.assertEquals;

import org.junit.Test;

public class NavigationPolicyTest {
    @Test public void keepsDashboardPagesInsideWebView() {
        assertEquals(NavigationPolicy.Decision.INTERNAL,
                NavigationPolicy.classify("https://89philgood.github.io/meteo/"));
        assertEquals(NavigationPolicy.Decision.INTERNAL,
                NavigationPolicy.classify("https://89philgood.github.io/meteo/?tv=1"));
        assertEquals(NavigationPolicy.Decision.INTERNAL,
                NavigationPolicy.classify("https://89philgood.github.io/meteo/sub/page"));
        assertEquals(NavigationPolicy.Decision.INTERNAL,
                NavigationPolicy.classify("https://89philgood.github.io/meteo/./sub/page"));
        assertEquals(NavigationPolicy.Decision.INTERNAL,
                NavigationPolicy.classify("blob:https://89philgood.github.io/meteo/id"));
        assertEquals(NavigationPolicy.Decision.INTERNAL, NavigationPolicy.classify("about:blank"));
        assertEquals(NavigationPolicy.Decision.BLOCKED, NavigationPolicy.classify("about:srcdoc"));
        assertEquals(NavigationPolicy.Decision.INTERNAL,
                NavigationPolicy.classify("blob:https://89philgood.github.io/opaque-id"));
        assertEquals(NavigationPolicy.Decision.INTERNAL,
                NavigationPolicy.classify("blob:https://89philgood.github.io/another-opaque-id"));
        assertEquals(NavigationPolicy.Decision.BLOCKED,
                NavigationPolicy.classify("blob:https://evil.example/meteo/id"));
        assertEquals(NavigationPolicy.Decision.BLOCKED,
                NavigationPolicy.classify("blob:https://89philgood.github.io:444/opaque-id"));
        assertEquals(NavigationPolicy.Decision.BLOCKED,
                NavigationPolicy.classify("blob:https://user@89philgood.github.io/opaque-id"));
        assertEquals(NavigationPolicy.Decision.BLOCKED,
                NavigationPolicy.classify("blob:null/opaque-id"));
    }

    @Test public void sendsExternalWebPagesToBrowser() {
        assertEquals(NavigationPolicy.Decision.EXTERNAL,
                NavigationPolicy.classify("https://tryvoha.online/"));
        assertEquals(NavigationPolicy.Decision.EXTERNAL,
                NavigationPolicy.classify("https://github.com/89PhilGood/meteo"));
        assertEquals(NavigationPolicy.Decision.EXTERNAL,
                NavigationPolicy.classify("http://89philgood.github.io/meteo/"));
        assertEquals(NavigationPolicy.Decision.EXTERNAL,
                NavigationPolicy.classify("https://89philgood.github.io:444/meteo/"));
        assertEquals(NavigationPolicy.Decision.EXTERNAL,
                NavigationPolicy.classify("https://89philgood.github.io/meteo/../other"));
        assertEquals(NavigationPolicy.Decision.EXTERNAL,
                NavigationPolicy.classify("https://89philgood.github.io/meteo/%2e%2e/other"));
        assertEquals(NavigationPolicy.Decision.EXTERNAL,
                NavigationPolicy.classify("https://89philgood.github.io/meteo/%2E%2E/other"));
        assertEquals(NavigationPolicy.Decision.INTERNAL,
                NavigationPolicy.classify("https://89philgood.github.io/other/../meteo"));
    }

    @Test public void rejectsLookalikeHostsAndUntrustedSchemes() {
        assertEquals(NavigationPolicy.Decision.EXTERNAL,
                NavigationPolicy.classify("https://89philgood.github.io.evil.example/meteo/"));
        assertEquals(NavigationPolicy.Decision.EXTERNAL,
                NavigationPolicy.classify("https://evil.example/89philgood.github.io/meteo/"));
        assertEquals(NavigationPolicy.Decision.EXTERNAL,
                NavigationPolicy.classify("https://user@89philgood.github.io/meteo/"));
        assertEquals(NavigationPolicy.Decision.BLOCKED,
                NavigationPolicy.classify("javascript:alert(1)"));
        assertEquals(NavigationPolicy.Decision.BLOCKED,
                NavigationPolicy.classify("file:///etc/passwd"));
        assertEquals(NavigationPolicy.Decision.BLOCKED,
                NavigationPolicy.classify("intent://example/#Intent;scheme=https;end"));
        assertEquals(NavigationPolicy.Decision.BLOCKED, NavigationPolicy.classify("not a url"));
        assertEquals(NavigationPolicy.Decision.BLOCKED, NavigationPolicy.classify(null));
    }

    @Test public void permitsSupportedContactSchemesToOpenExternally() {
        assertEquals(NavigationPolicy.Decision.EXTERNAL,
                NavigationPolicy.classify("mailto:support@example.com"));
        assertEquals(NavigationPolicy.Decision.EXTERNAL,
                NavigationPolicy.classify("tel:+380441234567"));
        assertEquals(NavigationPolicy.Decision.EXTERNAL,
                NavigationPolicy.classify("sms:+380441234567"));
    }
}
