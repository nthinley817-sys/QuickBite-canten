package com.quickbite.dsa;

import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;
import java.util.NoSuchElementException;
import java.util.Random;
import java.util.function.Function;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** Plain unit tests for com.quickbite.dsa: no Spring context or database needed. */
class DataStructuresTest {

    @Test
    void orderQueueIsFirstInFirstOut() {
        OrderQueue<String> q = new OrderQueue<>();
        assertTrue(q.isEmpty());
        assertNull(q.peek());
        q.enqueue("QB-1");
        q.enqueue("QB-2");
        q.enqueue("QB-3");
        assertEquals(3, q.size());
        assertEquals("QB-1", q.peek());
        assertEquals(List.of("QB-1", "QB-2", "QB-3"), q.toList());
        assertEquals("QB-1", q.dequeue());
        assertEquals("QB-2", q.dequeue());
        q.enqueue("QB-4");
        assertEquals("QB-3", q.dequeue());
        assertEquals("QB-4", q.dequeue());
        assertTrue(q.isEmpty());
        assertThrows(NoSuchElementException.class, q::dequeue);
        q.enqueue("QB-5"); // tail must have been reset when the queue emptied
        assertEquals(List.of("QB-5"), q.toList());
    }

    @Test
    void priorityQueuePollsSmallestFirstAndGrows() {
        PriorityOrderQueue<Integer> pq = new PriorityOrderQueue<>(Comparator.naturalOrder());
        List<Integer> values = new ArrayList<>();
        Random rnd = new Random(42);
        for (int i = 0; i < 200; i++) values.add(rnd.nextInt(1000)); // more than the initial capacity of 16
        values.forEach(pq::add);
        List<Integer> expected = new ArrayList<>(values);
        Collections.sort(expected);
        assertEquals(expected.get(0), pq.peek());
        assertEquals(expected, pq.toSortedList());
        assertEquals(200, pq.size()); // toSortedList must not consume the queue
        List<Integer> polled = new ArrayList<>();
        while (!pq.isEmpty()) polled.add(pq.poll());
        assertEquals(expected, polled);
        assertNull(pq.poll());
    }

    @Test
    void priorityQueueBreaksTiesByArrival() {
        record O(String id, boolean high, int arrived) { }
        Comparator<O> urgency = Comparator.comparingInt((O o) -> o.high() ? 0 : 1).thenComparingInt(O::arrived);
        PriorityOrderQueue<O> pq = new PriorityOrderQueue<>(urgency);
        pq.add(new O("normal-early", false, 1));
        pq.add(new O("high-late", true, 5));
        pq.add(new O("normal-late", false, 6));
        pq.add(new O("high-early", true, 2));
        assertEquals(List.of("high-early", "high-late", "normal-early", "normal-late"),
                pq.toSortedList().stream().map(O::id).toList());
    }

    @Test
    void hashTablePutGetReplaceRemove() {
        ChainedHashTable<String, String> t = new ChainedHashTable<>(10);
        assertNull(t.put("upper-M001", "Momo"));
        t.put("upper-M002", "Chicken Momo");
        assertEquals("Momo", t.get("upper-M001"));
        assertEquals("Momo", t.put("upper-M001", "Veg Momo")); // replace returns old value
        assertEquals(2, t.size());
        assertEquals("Veg Momo", t.remove("upper-M001"));
        assertFalse(t.containsKey("upper-M001"));
        assertNull(t.remove("missing"));
        assertEquals(1, t.size());
    }

    @Test
    void hashTableChainsCollisionsInOneBucket() {
        // one bucket that never grows: every key collides
        ChainedHashTable<String, String> t = new ChainedHashTable<>(1, Double.POSITIVE_INFINITY);
        t.put("a", "A");
        t.put("b", "B");
        t.put("c", "C");
        assertEquals(2, t.collisions());
        assertEquals(3, t.longestChain());
        assertEquals("A", t.get("a"));
        ChainedHashTable.Lookup<String> l = t.lookup("a");
        assertEquals(3, l.comparisons()); // newest at the head, so "a" is last in the chain
        t.remove("b"); // remove from the middle of a chain
        assertEquals(List.of(List.of("C", "A")), t.bucketContents());
    }

    @Test
    void hashTableGrowsAndRehashesPastLoadFactor() {
        ChainedHashTable<String, Integer> t = new ChainedHashTable<>(4); // grows past 0.75 entries per bucket
        for (int i = 0; i < 100; i++) t.put("QB-" + (1000 + i), i);
        assertEquals(100, t.size());
        assertTrue(t.loadFactor() <= ChainedHashTable.DEFAULT_MAX_LOAD_FACTOR);
        assertEquals(256, t.bucketCount()); // 4 -> 8 -> ... -> 256
        assertEquals(6, t.resizes());
        assertEquals(4, t.initialBucketCount());
        for (int i = 0; i < 100; i++) assertEquals(i, t.get("QB-" + (1000 + i))); // nothing lost in rehashing
        int stored = 0;
        for (List<Integer> chain : t.bucketContents()) stored += chain.size();
        assertEquals(100, stored);
    }

    @Test
    void hashOfStringMatchesPolynomialFormula() {
        assertEquals("QB-1042".hashCode(), ChainedHashTable.hash("QB-1042"));
        ChainedHashTable<String, String> t = new ChainedHashTable<>(10);
        int b = t.bucketOf("QB-1042");
        assertTrue(b >= 0 && b < 10);
    }

    @Test
    void mergeSortSortsAndIsStable() {
        record O(String id, int total) { }
        List<O> input = List.of(new O("a", 50), new O("b", 20), new O("c", 50), new O("d", 10), new O("e", 20));
        MergeSort.Result<O> r = MergeSort.sortWithStats(input, Comparator.comparingInt(O::total));
        // equal totals keep their original order: b before e, a before c
        assertEquals(List.of("d", "b", "e", "a", "c"), r.sorted().stream().map(O::id).toList());
        assertTrue(r.comparisons() > 0);
        assertEquals("a", input.get(0).id()); // input untouched

        Random rnd = new Random(7);
        List<Integer> big = new ArrayList<>();
        for (int i = 0; i < 500; i++) big.add(rnd.nextInt());
        List<Integer> expected = new ArrayList<>(big);
        Collections.sort(expected);
        assertEquals(expected, MergeSort.sort(big, Comparator.naturalOrder()));
        assertEquals(List.of(), MergeSort.sort(List.<Integer>of(), Comparator.naturalOrder()));
    }

    @Test
    void binarySearchFindsInLogSteps() {
        List<Integer> sorted = new ArrayList<>();
        for (int i = 0; i < 1000; i++) sorted.add(i * 2); // 0, 2, 4, ... 1998
        BinarySearch.Result<Integer> hit = BinarySearch.search(sorted, 1042, Function.identity(), Comparator.naturalOrder());
        assertTrue(hit.found());
        assertEquals(521, hit.index());
        assertTrue(hit.steps() <= 10, "1000 items should need at most 10 steps, took " + hit.steps());

        BinarySearch.Result<Integer> miss = BinarySearch.search(sorted, 1043, Function.identity(), Comparator.naturalOrder());
        assertFalse(miss.found());
        assertEquals(-1, miss.index());

        assertFalse(BinarySearch.search(List.<Integer>of(), 1, Function.identity(), Comparator.naturalOrder()).found());
    }

    // ---- Edge cases -------------------------------------------------------------------------

    @Test
    void orderQueueSizeAndIterationStayConsistent() {
        OrderQueue<Integer> q = new OrderQueue<>();
        for (int i = 1; i <= 5; i++) q.enqueue(i);
        q.dequeue();
        q.dequeue();
        assertEquals(3, q.size());
        List<Integer> seen = new ArrayList<>();
        for (Integer v : q) seen.add(v); // the iterator walks front to rear without removing anything
        assertEquals(List.of(3, 4, 5), seen);
        assertEquals(3, q.size());
        while (!q.isEmpty()) q.dequeue();
        assertEquals(0, q.size());
        assertEquals(List.of(), q.toList());
        assertNull(q.peek());
    }

    @Test
    void priorityQueueOnEmptyAndSingleItem() {
        PriorityOrderQueue<Integer> pq = new PriorityOrderQueue<>(Comparator.naturalOrder());
        assertTrue(pq.isEmpty());
        assertNull(pq.peek());
        assertNull(pq.poll());
        assertEquals(List.of(), pq.toSortedList());
        pq.add(7);
        assertEquals(7, pq.peek());
        assertEquals(7, pq.poll());
        assertTrue(pq.isEmpty());
    }

    @Test
    void priorityQueueKeepsDuplicates() {
        PriorityOrderQueue<Integer> pq = new PriorityOrderQueue<>(Comparator.naturalOrder());
        List.of(3, 1, 3, 1, 2).forEach(pq::add);
        assertEquals(List.of(1, 1, 2, 3, 3), pq.toSortedList());
    }

    @Test
    void hashTableRejectsInvalidSettings() {
        assertThrows(IllegalArgumentException.class, () -> new ChainedHashTable<String, String>(0));
        assertThrows(IllegalArgumentException.class, () -> new ChainedHashTable<String, String>(4, 0));
        assertThrows(IllegalArgumentException.class, () -> new ChainedHashTable<String, String>(4, -1));
    }

    @Test
    void hashTableLookupReportsMissesWithoutChangingAnything() {
        ChainedHashTable<String, String> t = new ChainedHashTable<>(8);
        t.put("QB-1001", "Table 5");
        ChainedHashTable.Lookup<String> miss = t.lookup("QB-9999");
        assertFalse(miss.found());
        assertNull(miss.value());
        assertTrue(miss.bucket() >= 0 && miss.bucket() < t.bucketCount());
        assertEquals(1, t.size());
    }

    @Test
    void mergeSortHandlesSmallSortedAndReversedInput() {
        Comparator<Integer> natural = Comparator.naturalOrder();
        assertEquals(List.of(4), MergeSort.sort(List.of(4), natural));
        assertEquals(List.of(1, 2, 3, 4, 5), MergeSort.sort(List.of(1, 2, 3, 4, 5), natural));
        assertEquals(List.of(1, 2, 3, 4, 5), MergeSort.sort(List.of(5, 4, 3, 2, 1), natural));
        assertEquals(List.of(2, 2, 2), MergeSort.sort(List.of(2, 2, 2), natural));
    }

    @Test
    void mergeSortStaysWithinNLogNComparisons() {
        List<Integer> input = new ArrayList<>();
        Random rnd = new Random(1);
        for (int i = 0; i < 1024; i++) input.add(rnd.nextInt());
        long comparisons = MergeSort.sortWithStats(input, Comparator.naturalOrder()).comparisons();
        // n log2 n = 1024 * 10 = 10,240; bubble sort would need about 523,776
        assertTrue(comparisons <= 10_240, "took " + comparisons + " comparisons");
    }

    @Test
    void binarySearchFindsBothEndsAndSingleItems() {
        List<Integer> sorted = List.of(10, 20, 30, 40, 50, 60, 70);
        assertEquals(0, BinarySearch.search(sorted, 10, Function.identity(), Comparator.naturalOrder()).index());
        assertEquals(6, BinarySearch.search(sorted, 70, Function.identity(), Comparator.naturalOrder()).index());
        assertFalse(BinarySearch.search(sorted, 5, Function.identity(), Comparator.naturalOrder()).found());  // below range
        assertFalse(BinarySearch.search(sorted, 99, Function.identity(), Comparator.naturalOrder()).found()); // above range
        BinarySearch.Result<Integer> one = BinarySearch.search(List.of(42), 42, Function.identity(), Comparator.naturalOrder());
        assertTrue(one.found());
        assertEquals(1, one.steps());
    }
}
