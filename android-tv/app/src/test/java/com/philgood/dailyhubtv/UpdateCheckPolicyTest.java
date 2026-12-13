package com.philgood.dailyhubtv;

import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

public class UpdateCheckPolicyTest {
    private static final long SIX_HOURS = 6L * 60L * 60L * 1000L;

    @Test public void checksImmediatelyWhenThereIsNoSuccessfulCheck() {
        assertTrue(UpdateCheckPolicy.shouldCheckNow(0L, 1000L, SIX_HOURS));
    }

    @Test public void skipsChecksInsideTheSixHourWindow() {
        assertFalse(UpdateCheckPolicy.shouldCheckNow(1000L, 1000L + SIX_HOURS - 1L, SIX_HOURS));
    }

    @Test public void checksAgainAfterSixHours() {
        assertTrue(UpdateCheckPolicy.shouldCheckNow(1000L, 1000L + SIX_HOURS, SIX_HOURS));
    }

    @Test public void checksAgainIfTheSystemClockMovesBackwards() {
        assertTrue(UpdateCheckPolicy.shouldCheckNow(5000L, 4000L, SIX_HOURS));
    }
}
