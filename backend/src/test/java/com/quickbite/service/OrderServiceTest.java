package com.quickbite.service;

import com.quickbite.dto.OrderDto;
import com.quickbite.dto.OrderSummaryDto;
import com.quickbite.exception.ForbiddenException;
import com.quickbite.exception.NotFoundException;
import com.quickbite.model.Order;
import com.quickbite.repository.CanteenRepository;
import com.quickbite.repository.MenuItemRepository;
import com.quickbite.repository.OrderRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * The payment and removal rules, with the database replaced by a Mockito mock,
 * so these run without PostgreSQL or Spring.
 */
class OrderServiceTest {

    private static final Instant NOW = Instant.now();
    private static final Instant TWO_DAYS_AGO = NOW.minus(Duration.ofDays(2));

    private OrderRepository repository;
    private OrderService service;

    @BeforeEach
    void setUp() {
        repository = mock(OrderRepository.class);
        when(repository.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));
        service = new OrderService(repository, mock(MenuItemRepository.class), mock(CanteenRepository.class),
                mock(JdbcTemplate.class));
    }

    private static Order order(String id, String canteenId, int total, Instant createdAt) {
        Order o = new Order();
        o.setId(id);
        o.setCanteenId(canteenId);
        o.setCanteen("upper".equals(canteenId) ? "Upper Canteen" : "Lower Canteen");
        o.setTotal(total);
        o.setStatus("Pending");
        o.setPriority("Normal");
        o.setCreatedAt(createdAt);
        return o;
    }

    // ---- Payments ---------------------------------------------------------------------------

    @Test
    void markingPaidRecordsWhenAndUndoClearsIt() {
        Order o = order("QB-1", "upper", 140, NOW);
        when(repository.findById("QB-1")).thenReturn(Optional.of(o));

        OrderDto paid = service.setPayment("QB-1", true, "upper");
        assertTrue(paid.paid());
        assertNotNull(paid.paidAt());

        OrderDto undone = service.setPayment("QB-1", false, "upper");
        assertFalse(undone.paid());
        assertNull(undone.paidAt());
    }

    @Test
    void markingPaidTwiceKeepsTheFirstPaymentTime() {
        Order o = order("QB-1", "upper", 140, NOW);
        Instant firstPaid = NOW.minus(Duration.ofMinutes(30));
        o.setPaid(true);
        o.setPaidAt(firstPaid);
        when(repository.findById("QB-1")).thenReturn(Optional.of(o));

        service.setPayment("QB-1", true, "upper");
        assertEquals(firstPaid, o.getPaidAt());
    }

    @Test
    void staffCannotChangeAnotherCanteensPayment() {
        when(repository.findById("QB-1")).thenReturn(Optional.of(order("QB-1", "upper", 140, NOW)));
        assertThrows(ForbiddenException.class, () -> service.setPayment("QB-1", true, "lower"));
        verify(repository, never()).save(any());
    }

    @Test
    void paymentMustSayPaidOrNot() {
        assertThrows(IllegalArgumentException.class, () -> service.setPayment("QB-1", null, "upper"));
    }

    // ---- Removing orders ----------------------------------------------------------------------

    @Test
    void removingAnOrderHidesItInsteadOfDeletingIt() {
        Order o = order("QB-1", "upper", 140, NOW);
        when(repository.findById("QB-1")).thenReturn(Optional.of(o));

        service.delete("QB-1", "upper");

        assertNotNull(o.getRemovedAt());
        verify(repository).save(o);
        verify(repository, never()).delete(any());
    }

    @Test
    void aRemovedOrderCountsAsGoneForEverythingElse() {
        Order o = order("QB-1", "upper", 140, NOW);
        o.setRemovedAt(NOW);
        when(repository.findById("QB-1")).thenReturn(Optional.of(o));

        assertThrows(NotFoundException.class, () -> service.getById("QB-1"));
        assertThrows(NotFoundException.class, () -> service.setPayment("QB-1", true, "upper"));
        assertThrows(NotFoundException.class, () -> service.updateStatus("QB-1", "Completed", "upper"));
    }

    // ---- Today's money --------------------------------------------------------------------------

    @Test
    void summaryKeepsMoneyFromRemovedOrdersAndSeparatesUnpaid() {
        Order paidThenRemoved = order("QB-1", "upper", 140, NOW);
        paidThenRemoved.setPaid(true);
        paidThenRemoved.setPaidAt(NOW);
        paidThenRemoved.setRemovedAt(NOW);

        Order paidToday = order("QB-2", "upper", 60, NOW);
        paidToday.setPaid(true);
        paidToday.setPaidAt(NOW);

        Order paidTwoDaysAgo = order("QB-3", "upper", 500, TWO_DAYS_AGO);
        paidTwoDaysAgo.setPaid(true);
        paidTwoDaysAgo.setPaidAt(TWO_DAYS_AGO);

        Order unpaid = order("QB-4", "upper", 80, NOW);

        Order unpaidButRemoved = order("QB-5", "upper", 999, NOW);
        unpaidButRemoved.setRemovedAt(NOW);

        when(repository.findByCanteenId("upper"))
                .thenReturn(List.of(paidThenRemoved, paidToday, paidTwoDaysAgo, unpaid, unpaidButRemoved));

        OrderSummaryDto s = service.summary("upper");
        assertEquals(4, s.ordersToday(), "placed today, removed ones included");
        assertEquals(2, s.paidOrdersToday());
        assertEquals(200, s.amountReceivedToday(), "140 (removed later) + 60; the old payment is not today's");
        assertEquals(1, s.awaitingPaymentCount(), "a removed unpaid order isn't waiting for payment");
        assertEquals(80, s.amountAwaitingPayment());
    }

    @Test
    void summaryForACanteenWithNoOrdersIsAllZero() {
        when(repository.findByCanteenId("lower")).thenReturn(List.of());
        assertEquals(new OrderSummaryDto(0, 0, 0, 0, 0), service.summary("lower"));
    }

    // ---- Ordering rules used by the staff pages -------------------------------------------------

    @Test
    void orderNumbersCompareAsNumbersNotText() {
        assertEquals(999, DataStructuresService.orderNumber("QB-999"));
        assertEquals(1000, DataStructuresService.orderNumber("QB-1000"));
        assertTrue(DataStructuresService.orderNumber("QB-999") < DataStructuresService.orderNumber("QB-1000"));
        assertTrue("QB-999".compareTo("QB-1000") > 0, "as text, QB-999 would wrongly sort after QB-1000");
        assertEquals(Long.MAX_VALUE, DataStructuresService.orderNumber("no digits"));
        assertEquals(Long.MAX_VALUE, DataStructuresService.orderNumber(null));
    }

    @Test
    void urgencyPutsHighFirstThenWhoeverOrderedFirst() {
        Order normalEarly = order("A", "upper", 10, NOW.minusSeconds(300));
        Order highLate = order("B", "upper", 10, NOW.minusSeconds(60));
        highLate.setPriority("High");
        Order normalLate = order("C", "upper", 10, NOW);
        List<Order> sorted = com.quickbite.dsa.MergeSort.sort(List.of(normalLate, normalEarly, highLate),
                DataStructuresService.BY_URGENCY);
        assertEquals(List.of("B", "A", "C"), sorted.stream().map(Order::getId).toList());
    }
}
