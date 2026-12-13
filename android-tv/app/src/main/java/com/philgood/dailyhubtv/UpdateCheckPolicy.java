package com.philgood.dailyhubtv;

public final class UpdateCheckPolicy {
    private UpdateCheckPolicy() { }

    public static boolean shouldCheckNow(long lastSuccessfulCheck, long now, long intervalMillis) {
        if (intervalMillis <= 0L || lastSuccessfulCheck <= 0L || now < lastSuccessfulCheck) return true;
        return now - lastSuccessfulCheck >= intervalMillis;
    }
}
