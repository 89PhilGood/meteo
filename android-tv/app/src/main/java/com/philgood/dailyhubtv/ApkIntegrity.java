package com.philgood.dailyhubtv;

import java.io.InputStream;
import java.security.MessageDigest;
import java.util.Locale;

public final class ApkIntegrity {
    private ApkIntegrity() { }

    public static boolean isValidSha256Digest(String digest) {
        return digest != null && digest.matches("(?i)^sha256:[0-9a-f]{64}$");
    }

    public static boolean matchesSha256(InputStream input, String expectedDigest) throws Exception {
        if (input == null || !isValidSha256Digest(expectedDigest)) return false;
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        byte[] buffer = new byte[8192];
        int read;
        while ((read = input.read(buffer)) != -1) {
            digest.update(buffer, 0, read);
        }
        StringBuilder actual = new StringBuilder("sha256:");
        for (byte value : digest.digest()) {
            actual.append(String.format(Locale.ROOT, "%02x", value & 0xff));
        }
        return MessageDigest.isEqual(
                actual.toString().getBytes("US-ASCII"),
                expectedDigest.toLowerCase(Locale.ROOT).getBytes("US-ASCII"));
    }
}
