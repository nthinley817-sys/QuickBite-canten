package com.quickbite.dto;

import java.time.Instant;

/** The signed-in staff member's own account details. Never includes the password hash. */
public record StaffProfileDto(String staffId, String canteenId, String displayName, Instant passwordChangedAt) {
}
