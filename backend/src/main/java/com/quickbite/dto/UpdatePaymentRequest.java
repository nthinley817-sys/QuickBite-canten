package com.quickbite.dto;

/** Body of PATCH /api/orders/{id}/payment: true once the customer has paid, false to undo a mistake. */
public record UpdatePaymentRequest(Boolean paid) {
}
