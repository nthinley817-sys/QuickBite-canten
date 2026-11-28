package com.quickbite.dto;

public record ChangePasswordRequest(String currentPassword, String newPassword) {
}
