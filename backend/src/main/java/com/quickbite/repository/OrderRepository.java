package com.quickbite.repository;

import com.quickbite.model.Order;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface OrderRepository extends JpaRepository<Order, String> {
    /** The canteen's visible orders, newest first (removed orders are left out). */
    List<Order> findByCanteenIdAndRemovedAtIsNullOrderByCreatedAtDesc(String canteenId);

    /** Visible orders, unsorted on purpose: the data-structures code sorts and queues these in Java. */
    List<Order> findByCanteenIdAndRemovedAtIsNull(String canteenId);

    /** Every order, removed ones included: used for the takings, which must not drop when an order is removed. */
    List<Order> findByCanteenId(String canteenId);
}
