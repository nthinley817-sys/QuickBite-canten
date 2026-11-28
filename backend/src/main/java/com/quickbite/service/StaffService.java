package com.quickbite.service;

import com.quickbite.dto.StaffProfileDto;
import com.quickbite.exception.UnauthorizedException;
import com.quickbite.model.Staff;
import com.quickbite.repository.StaffRepository;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.Optional;

@Service
public class StaffService {

    static final int MIN_PASSWORD_LENGTH = 8;
    static final int MAX_DISPLAY_NAME_LENGTH = 40;

    private final StaffRepository repository;
    private final PasswordEncoder encoder = new BCryptPasswordEncoder();

    public StaffService(StaffRepository repository) {
        this.repository = repository;
    }

    public Optional<Staff> authenticate(String staffId, String password) {
        if (staffId == null || password == null) return Optional.empty();
        return repository.findByStaffId(staffId.trim())
                .filter(s -> encoder.matches(password, s.getPasswordHash()));
    }

    public StaffProfileDto getProfile(String staffId) {
        return toDto(find(staffId));
    }

    public StaffProfileDto updateProfile(String staffId, String displayName) {
        Staff staff = find(staffId);
        String name = displayName == null ? "" : displayName.trim();
        if (name.length() > MAX_DISPLAY_NAME_LENGTH) {
            throw new IllegalArgumentException("Display name must be " + MAX_DISPLAY_NAME_LENGTH + " characters or fewer.");
        }
        staff.setDisplayName(name.isEmpty() ? null : name);
        return toDto(repository.save(staff));
    }

    /**
     * Wrong current password is a 400, not a 401: the session itself is still
     * valid, and a 401 would make the frontend sign the staff member out.
     */
    public StaffProfileDto changePassword(String staffId, String currentPassword, String newPassword) {
        Staff staff = find(staffId);
        if (currentPassword == null || !encoder.matches(currentPassword, staff.getPasswordHash())) {
            throw new IllegalArgumentException("Your current password is incorrect.");
        }
        if (newPassword == null || newPassword.length() < MIN_PASSWORD_LENGTH) {
            throw new IllegalArgumentException("New password must be at least " + MIN_PASSWORD_LENGTH + " characters.");
        }
        if (!newPassword.equals(newPassword.strip())) {
            throw new IllegalArgumentException("New password can't start or end with a space.");
        }
        if (encoder.matches(newPassword, staff.getPasswordHash())) {
            throw new IllegalArgumentException("New password must be different from your current one.");
        }
        staff.setPasswordHash(encoder.encode(newPassword));
        staff.setPasswordChangedAt(Instant.now());
        return toDto(repository.save(staff));
    }

    // The token names an account that no longer exists (e.g. its ID was changed
    // in the environment), so treat the session as expired.
    private Staff find(String staffId) {
        return repository.findByStaffId(staffId)
                .orElseThrow(() -> new UnauthorizedException("Your staff account was not found. Please sign in again."));
    }

    private static StaffProfileDto toDto(Staff s) {
        return new StaffProfileDto(s.getStaffId(), s.getCanteenId(), s.getDisplayName(), s.getPasswordChangedAt());
    }
}
