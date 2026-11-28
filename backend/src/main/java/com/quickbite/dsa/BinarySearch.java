package com.quickbite.dsa;

import java.util.Comparator;
import java.util.List;
import java.util.function.Function;

/**
 * Binary search over a list that is already sorted by the search key.
 *
 * THE IDEA
 *   Look at the MIDDLE item of the sorted list:
 *     - equal to what we want?   found it, stop
 *     - smaller than we want?    the answer can only be in the RIGHT half
 *     - bigger than we want?     the answer can only be in the LEFT half
 *   Throw the other half away and repeat on what's left.
 *
 *   Example: find 1010 in [1001, 1003, 1004, 1006, 1008, 1010, 1013]
 *     low=0 high=6  mid=3 -> 1006 < 1010, search right   low=4
 *     low=4 high=6  mid=5 -> 1010 = 1010, found at index 5 in 2 steps
 *
 * WHY IT IS FAST
 *   Every step halves what's left, so it takes about log2(n) steps:
 *   10 items -> 4 steps, 1,000 -> 10 steps, 1,000,000 -> 20 steps.
 *   A linear search (checking every item) could need all n steps.
 *
 * THE CATCH
 *   It only works if the list is SORTED by the key; otherwise throwing away
 *   half could throw away the answer. QuickBite merge-sorts first.
 *
 * COST: O(log n) time, O(1) extra space.
 */
public final class BinarySearch {

    private BinarySearch() {
        // Only static methods: nobody needs to create a BinarySearch object.
    }

    /** index is -1 when not found; steps counts the comparisons made. */
    public record Result<T>(int index, T element, int steps) {
        public boolean found() {
            return index >= 0;
        }
    }

    /**
     * @param sorted     the list, already sorted by the key
     * @param key        what we're looking for (e.g. the order number 1042)
     * @param keyOf      how to get the key from a list item (e.g. order -> its number)
     * @param comparator how to compare two keys
     */
    // Time: O(log n) worst and average, O(1) best | Space: O(1) | halves the range every step
    public static <T, K> Result<T> search(List<T> sorted, K key, Function<? super T, ? extends K> keyOf,
                                          Comparator<? super K> comparator) {
        int low = 0;                    // first index that could still hold the answer
        int high = sorted.size() - 1;   // last index that could still hold the answer
        int steps = 0;
        while (low <= high) {           // while there is still a range left to search
            // The middle of the range. ">>> 1" divides by 2 like (low + high) / 2,
            // but can't overflow: if low + high passes the largest int, "/ 2"
            // would give a negative index, while the unsigned shift stays correct.
            int mid = (low + high) >>> 1;
            steps++;
            int cmp = comparator.compare(keyOf.apply(sorted.get(mid)), key);   // middle key vs the key we want
            if (cmp == 0) {
                return new Result<>(mid, sorted.get(mid), steps);   // equal: found it
            }
            if (cmp < 0) {
                low = mid + 1;    // middle is too small: the answer is to the RIGHT of mid
            } else {
                high = mid - 1;   // middle is too big: the answer is to the LEFT of mid
            }
        }
        // low passed high: the range is empty, so the key isn't in the list.
        return new Result<>(-1, null, steps);
    }
}
