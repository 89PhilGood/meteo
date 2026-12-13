package com.philgood.dailyhubtv;

import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import org.junit.Test;

public class ApkIntegrityTest {
    private static final String HELLO_SHA256 =
            "sha256:2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824";

    @Test public void acceptsOnlyWellFormedSha256Digests() {
        assertTrue(ApkIntegrity.isValidSha256Digest(HELLO_SHA256));
        assertTrue(ApkIntegrity.isValidSha256Digest(HELLO_SHA256.toUpperCase()));
        assertFalse(ApkIntegrity.isValidSha256Digest(null));
        assertFalse(ApkIntegrity.isValidSha256Digest("sha1:" + HELLO_SHA256.substring(7)));
        assertFalse(ApkIntegrity.isValidSha256Digest("sha256:1234"));
    }

    @Test public void matchesExpectedContentDigest() throws Exception {
        assertTrue(ApkIntegrity.matchesSha256(
                new ByteArrayInputStream("hello".getBytes(StandardCharsets.UTF_8)), HELLO_SHA256));
    }

    @Test public void rejectsContentWithDifferentDigest() throws Exception {
        assertFalse(ApkIntegrity.matchesSha256(
                new ByteArrayInputStream("hello!".getBytes(StandardCharsets.UTF_8)), HELLO_SHA256));
    }
}
