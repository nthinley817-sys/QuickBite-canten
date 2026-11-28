package com.quickbite.controller;

import com.quickbite.auth.StaffTokenService;
import com.quickbite.dto.ChangePasswordRequest;
import com.quickbite.dto.StaffLoginRequest;
import com.quickbite.dto.StaffLoginResponse;
import com.quickbite.dto.StaffProfileDto;
import com.quickbite.dto.UpdateProfileRequest;
import com.quickbite.service.StaffService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/staff")
public class StaffController {

    private static final String AUTH = "Authorization";

    private final StaffService service;
    private final StaffTokenService tokens;

    public StaffController(StaffService service, StaffTokenService tokens) {
        this.service = service;
        this.tokens = tokens;
    }

    @PostMapping("/login")
    public StaffLoginResponse login(@RequestBody StaffLoginRequest req) {
        return service.authenticate(req.staffId(), req.password())
                .map(s -> new StaffLoginResponse(true, s.getStaffId(), s.getCanteenId(),
                        tokens.issue(s.getStaffId(), s.getCanteenId()), "Welcome back!"))
                .orElseGet(() -> new StaffLoginResponse(false, req.staffId(), null, null, "Invalid staff ID or password."));
    }

    // Staff can only ever read or change their own account: the target is the
    // staff ID inside the signed token, never one sent in the request.

    @GetMapping("/me")
    public StaffProfileDto me(@RequestHeader(value = AUTH, required = false) String auth) {
        return service.getProfile(tokens.requireStaff(auth).staffId());
    }

    @PutMapping("/me")
    public StaffProfileDto updateMe(@RequestHeader(value = AUTH, required = false) String auth,
                                    @RequestBody UpdateProfileRequest req) {
        return service.updateProfile(tokens.requireStaff(auth).staffId(), req.displayName());
    }

    @PostMapping("/me/password")
    public StaffProfileDto changePassword(@RequestHeader(value = AUTH, required = false) String auth,
                                          @RequestBody ChangePasswordRequest req) {
        return service.changePassword(tokens.requireStaff(auth).staffId(), req.currentPassword(), req.newPassword());
    }
}
