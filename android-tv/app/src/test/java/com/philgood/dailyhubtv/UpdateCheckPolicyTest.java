package com.philgood.dailyhubtv;

import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

public class UpdateCheckPolicyTest {
    private static final long DAY = 24L * 60L * 60L * 1000L;

    @Test public void checksImmediatelyWhenThereIsNoSuccessfulCheck() {
        assertTrue(UpdateCheckPolicy.shouldCheckNow(0L, 1000L, DAY));
    }

    @Test public void skipsChecksInsideTheTwentyFourHourWindow() {
        assertFalse(UpdateCheckPolicy.shouldCheckNow(1000L, 1000L + DAY - 1L, DAY));
    }

    @Test public void checksAgainAfterTwentyFourHours() {
        assertTrue(UpdateCheckPolicy.shouldCheckNow(1000L, 1000L + DAY, DAY));
    }

    @Test public void checksAgainIfTheSystemClockMovesBackwards() {
        assertTrue(UpdateCheckPolicy.shouldCheckNow(5000L, 4000L, DAY));
    }
}
