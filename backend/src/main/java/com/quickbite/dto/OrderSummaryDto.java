package com.quickbite.dto;

/**
 * Today's figures for one canteen (GET /api/orders/summary). "Today" is the
 * canteen's local day. Money is whole Ngultrum.
 *
 * Removed orders still count: removing an order tidies the lists, it doesn't
 * undo money that was taken.
 */
public record OrderSummaryDto(
        /** Orders placed today, including ones since removed. */
        int ordersToday,
        /** Orders whose payment was recorded today. */
        int paidOrdersToday,
        /** Money received today: the totals of orders paid today. */
        int amountReceivedToday,
        /** Orders still on the lists (any day) that haven't been paid yet. */
        int awaitingPaymentCount,
        /** What those unpaid orders add up to. */
        int amountAwaitingPayment
) {
}
