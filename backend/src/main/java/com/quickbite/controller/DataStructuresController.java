package com.quickbite.controller;

import com.quickbite.auth.StaffTokenService;
import com.quickbite.dto.DsaResponses.HashView;
import com.quickbite.dto.DsaResponses.PriorityView;
import com.quickbite.dto.DsaResponses.ProcessNextView;
import com.quickbite.dto.DsaResponses.QueueView;
import com.quickbite.dto.DsaResponses.SearchView;
import com.quickbite.dto.DsaResponses.ServedView;
import com.quickbite.dto.DsaResponses.SortView;
import com.quickbite.dto.DsaResponses.TableLookupView;
import com.quickbite.service.DataStructuresService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Staff-only endpoints that run QuickBite's own data structures (com.quickbite.dsa)
 * over the signed-in staff member's canteen. The real staff pages use them:
 * Pending (priority queue), Processing (FIFO queue), Completed (merge sort) and
 * the order search (binary search by order number, hash table by table number).
 */
@RestController
@RequestMapping("/api/dsa")
public class DataStructuresController {

    private static final String AUTH = "Authorization";

    private final DataStructuresService service;
    private final StaffTokenService tokens;

    public DataStructuresController(DataStructuresService service, StaffTokenService tokens) {
        this.service = service;
        this.tokens = tokens;
    }

    @GetMapping("/queue")
    public QueueView queue(@RequestHeader(value = AUTH, required = false) String auth) {
        return service.queue(tokens.requireStaff(auth).canteenId());
    }

    /** Dequeues the front order and moves it to Processing. */
    @PostMapping("/queue/process-next")
    public ProcessNextView processNext(@RequestHeader(value = AUTH, required = false) String auth) {
        return service.processNext(tokens.requireStaff(auth).canteenId());
    }

    @GetMapping("/priority")
    public PriorityView priority(@RequestHeader(value = AUTH, required = false) String auth) {
        return service.priority(tokens.requireStaff(auth).canteenId());
    }

    @GetMapping("/hash")
    public HashView hash(@RequestParam(required = false) String key,
                         @RequestHeader(value = AUTH, required = false) String auth) {
        return service.hash(tokens.requireStaff(auth).canteenId(), key);
    }

    @GetMapping("/orders/sorted")
    public SortView sorted(@RequestParam(defaultValue = "Time") String by,
                           @RequestParam(defaultValue = "Descending") String dir,
                           @RequestHeader(value = AUTH, required = false) String auth) {
        return service.sort(tokens.requireStaff(auth).canteenId(), by, dir);
    }

    @GetMapping("/orders/search")
    public SearchView search(@RequestParam String q,
                             @RequestHeader(value = AUTH, required = false) String auth) {
        return service.search(tokens.requireStaff(auth).canteenId(), q);
    }

    // ---- Used by the real Pending / Processing pages and the order search box ----

    /** Pending page: poll() the priority queue's next order and start preparing it. */
    @PostMapping("/priority/start-next")
    public ServedView startNext(@RequestHeader(value = AUTH, required = false) String auth) {
        return service.startNextPending(tokens.requireStaff(auth).canteenId());
    }

    /** Processing page: the kitchen's orders in a FIFO queue. */
    @GetMapping("/processing")
    public QueueView processing(@RequestHeader(value = AUTH, required = false) String auth) {
        return service.processingQueue(tokens.requireStaff(auth).canteenId());
    }

    /** Processing page: dequeue() the front order and mark it Completed. */
    @PostMapping("/processing/complete-next")
    public ServedView completeNext(@RequestHeader(value = AUTH, required = false) String auth) {
        return service.completeNextProcessing(tokens.requireStaff(auth).canteenId());
    }

    /** Search box: a table's orders, from a hash table keyed by table number. */
    @GetMapping("/table")
    public TableLookupView table(@RequestParam int number,
                                 @RequestHeader(value = AUTH, required = false) String auth) {
        return service.ordersAtTable(tokens.requireStaff(auth).canteenId(), number);
    }
}
